// ======================================================================
// API ĐƠN HÀNG (phía khách)
//   POST /api/checkout/quote             xem trước tạm tính, giảm giá voucher, phí ship, tổng tiền
//   GET  /api/checkout/shipping          bảng phí ship theo khu vực
//   POST /api/orders                     đặt hàng từ giỏ (F05, F47), có voucher
//   GET  /api/orders                     đơn của tôi (F07)
//   POST /api/orders/:id/cancel          tự hủy khi còn Chờ xác nhận
//   POST /api/order-items/:id/review     đánh giá người bán sau khi đơn hoàn thành (F56)
// ======================================================================
const express = require("express");
const { db, transaction, nowIso } = require("../db");
const { ApiError } = require("../errors");
const { requireLogin } = require("../session");
const checkout = require("../checkout");
const { voucherView } = require("../vouchers");
const o = require("../orders");
const v = require("../validate");

const router = express.Router();

const PAYMENTS = ["cod", "transfer", "vnpay"];

// Đọc thông tin nhận hàng chung cho "xem trước" và "đặt hàng"
function readDelivery(body) {
  const delivery = body.delivery === "pickup" ? "pickup" : "ship";
  return { delivery, shipRegion: delivery === "ship" ? String(body.shipRegion || "") : "" };
}

// ---------- Xem trước tổng tiền (giỏ hàng gọi mỗi khi đổi số lượng / voucher / khu vực) ----------
// Trình duyệt chỉ hiển thị; số tiền thật luôn do server tính lại khi đặt hàng.
router.post("/checkout/quote", requireLogin, (req, res) => {
  const { delivery, shipRegion } = readDelivery(req.body);
  const q = checkout.quote({ items: req.body.items, user: req.user, delivery, shipRegion, voucherCode: req.body.voucherCode });
  res.json({
    subtotal: q.subtotal,
    shopSubtotal: q.shopSubtotal,
    discount: q.discount,
    voucher: q.voucher ? voucherView(q.voucher) : null,
    shippingFee: q.shippingFee,
    total: q.total,
    freeShipFrom: checkout.SHIPPING.freeShipFrom,
  });
});

// Phí ship và ngưỡng miễn phí cho giao diện (không cần đăng nhập)
router.get("/checkout/shipping", (req, res) => {
  res.json(checkout.SHIPPING);
});

// ---------- F05 + F47: Đặt hàng ----------
router.post("/orders", requireLogin, (req, res) => {
  const body = req.body;
  const clientKey = String(body.clientKey || "");
  if (!/^[A-Za-z0-9-]{8,64}$/.test(clientKey)) throw new ApiError(400, "Thiếu mã đặt hàng, hãy tải lại trang.");

  // Bấm "Đặt hàng" hai lần (cùng clientKey) → trả lại đơn đã tạo, không tạo đơn thứ hai
  const existing = db.prepare("SELECT * FROM orders WHERE user_id = ? AND client_key = ?").get(req.user.id, clientKey);
  if (existing) return res.json({ order: o.orderView(existing, false), duplicate: true });

  const recipientName = v.cleanText(body.recipientName, { field: "recipientName", label: "Họ tên người nhận", min: 2, max: 60 });
  const phone = String(body.phone || "").replace(/[\s.]/g, "");
  if (!/^(0|\+84)\d{9}$/.test(phone)) throw new ApiError(400, "Số điện thoại gồm 10 số, bắt đầu bằng 0.", { field: "phone" });
  const { delivery, shipRegion } = readDelivery(body);
  const address = delivery === "ship" ? v.cleanText(body.address, { field: "address", label: "Địa chỉ giao hàng", min: 10, max: 200 }) : "";
  const payment = PAYMENTS.includes(body.payment) ? body.payment : "cod";

  // Tính tiền và tạo đơn trong CÙNG một giao dịch: hai người dùng lượt voucher cuối cùng
  // cùng lúc thì chỉ một người được (SQLite xử lý lần lượt từng giao dịch ghi).
  const order = transaction(() => {
    const q = checkout.quote({ items: body.items, user: req.user, delivery, shipRegion, voucherCode: body.voucherCode });
    const now = nowIso();
    const result = db
      .prepare(
        `INSERT INTO orders (user_id, client_key, recipient_name, phone, delivery, address, payment, subtotal, voucher_id, voucher_code,
           discount, ship_region, shipping_fee, total, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.user.id, clientKey, recipientName, phone, delivery, address, payment, q.subtotal,
        q.voucher ? q.voucher.id : null, q.voucher ? q.voucher.code : null, q.discount, q.shipRegion, q.shippingFee, q.total, now, now);
    const orderId = Number(result.lastInsertRowid);

    const insertItem = db.prepare(
      "INSERT INTO order_items (order_id, kind, product_id, listing_id, name, image, price, quantity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const line of q.lines) {
      insertItem.run(orderId, line.kind, line.productId || null, line.listingId || null, line.name, line.image, line.price, line.quantity);
      // F47: có đơn thì tin bị giữ
      if (line.kind === "listing") db.prepare("UPDATE listings SET status = 'reserved', order_id = ? WHERE id = ?").run(orderId, line.listingId);
    }
    return db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  });

  res.status(201).json({ order: o.orderView(order, false) });
});

// ---------- F07: Đơn của tôi ----------
router.get("/orders", requireLogin, (req, res) => {
  const orders = db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC").all(req.user.id);
  res.json({ orders: orders.map((order) => o.orderView(order, false)) });
});

function findOwnOrder(id, user) {
  const order = o.findOrder(id);
  if (order.user_id !== user.id) throw new ApiError(403, "Bạn chỉ xem được đơn hàng của chính mình.");
  return order;
}

router.post("/orders/:id/cancel", requireLogin, (req, res) => {
  const order = findOwnOrder(req.params.id, req.user);
  if (order.status !== "pending") throw new ApiError(400, "Đơn đã được shop xác nhận, hãy liên hệ shop để hủy.");
  o.cancelOrder(order, "");
  res.json({ ok: true });
});

// ---------- F56: Đánh giá người bán ----------
router.post("/order-items/:id/review", requireLogin, (req, res) => {
  const itemId = v.toPositiveInt(req.params.id);
  const item = itemId && db.prepare("SELECT * FROM order_items WHERE id = ?").get(itemId);
  if (!item) throw new ApiError(404, "Không tìm thấy dòng đơn này.");
  const order = findOwnOrder(item.order_id, req.user);
  if (item.kind !== "listing") throw new ApiError(400, "Chỉ đánh giá được người bán của thẻ ký gửi.");
  if (order.status !== "completed") throw new ApiError(400, "Đơn hoàn thành mới đánh giá được người bán.");
  if (db.prepare("SELECT 1 FROM seller_reviews WHERE order_item_id = ?").get(item.id)) {
    throw new ApiError(409, "Bạn đã đánh giá thẻ này rồi.");
  }

  const stars = Number(req.body.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new ApiError(400, "Hãy chọn từ 1 đến 5 sao.", { field: "stars" });
  const comment = v.cleanText(req.body.comment, { field: "comment", label: "Nhận xét", min: 0, max: 500 });
  const listing = db.prepare("SELECT seller_id FROM listings WHERE id = ?").get(item.listing_id);

  db.prepare(
    "INSERT INTO seller_reviews (order_item_id, listing_id, seller_id, buyer_id, stars, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(item.id, item.listing_id, listing.seller_id, req.user.id, stars, comment, nowIso());
  res.status(201).json({ ok: true });
});

module.exports = router;
