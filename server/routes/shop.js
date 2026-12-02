// ======================================================================
// API CỬA HÀNG (phía khách)
//   GET  /api/promotions                 banner / sự kiện đang chạy (slider trang chủ)
//   GET  /api/vouchers/public            voucher đang áp dụng cho mọi người (hiện gợi ý ở giỏ hàng)
//   GET  /api/products/:id/reviews       điểm trung bình, các đánh giá, tôi có được đánh giá không
//   POST /api/products/:id/reviews       đánh giá sản phẩm: chỉ người đã nhận hàng, mỗi sản phẩm 1 lần
// ======================================================================
const express = require("express");
const { db, nowIso } = require("../db");
const { ApiError } = require("../errors");
const { requireLogin } = require("../session");
const { voucherView } = require("../vouchers");
const o = require("../orders");
const v = require("../validate");

const router = express.Router();

router.get("/promotions", (req, res) => {
  const now = nowIso();
  const rows = db
    .prepare("SELECT * FROM promotions WHERE active = 1 AND starts_at <= ? AND ends_at > ? ORDER BY sort_order, id LIMIT 6")
    .all(now, now);
  res.json({
    promotions: rows.map((p) => ({ id: p.id, title: p.title, subtitle: p.subtitle, image: p.image, link: p.link, voucherCode: p.voucher_code, endsAt: p.ends_at })),
  });
});

router.get("/vouchers/public", (req, res) => {
  const now = nowIso();
  const rows = db
    .prepare("SELECT * FROM vouchers WHERE active = 1 AND starts_at <= ? AND ends_at > ? ORDER BY min_order, id")
    .all(now, now)
    .map(voucherView)
    .filter((voucher) => voucher.usageLimit === null || voucher.used < voucher.usageLimit);
  res.json({ vouchers: rows.map(({ used, usageLimit, ...rest }) => rest) });
});

// ---------- Đánh giá sản phẩm ----------
function findActiveProduct(id) {
  const productId = v.toPositiveInt(id);
  const row = productId && db.prepare("SELECT id, name FROM products WHERE id = ? AND active = 1").get(productId);
  if (!row) throw new ApiError(404, "Không tìm thấy sản phẩm này.");
  return row;
}

// Đơn đã hoàn thành gần nhất của người này có chứa sản phẩm (để chứng minh đã mua)
function completedOrderWith(productId, userId) {
  return db
    .prepare(
      `SELECT od.id FROM orders od JOIN order_items oi ON oi.order_id = od.id
       WHERE od.user_id = ? AND od.status = 'completed' AND oi.kind = 'product' AND oi.product_id = ?
       ORDER BY od.id DESC LIMIT 1`
    )
    .get(userId, productId);
}

router.get("/products/:id/reviews", (req, res) => {
  const product = findActiveProduct(req.params.id);
  const rows = db
    .prepare(
      `SELECT r.stars, r.comment, r.created_at, u.display_name FROM product_reviews r JOIN users u ON u.id = r.user_id
       WHERE r.product_id = ? AND r.hidden = 0 ORDER BY r.id DESC LIMIT 50`
    )
    .all(product.id);
  const summary = db
    .prepare("SELECT COUNT(*) AS n, ROUND(AVG(stars), 1) AS avg FROM product_reviews WHERE product_id = ? AND hidden = 0")
    .get(product.id);
  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: db.prepare("SELECT COUNT(*) AS n FROM product_reviews WHERE product_id = ? AND hidden = 0 AND stars = ?").get(product.id, stars).n,
  }));

  let myState = "guest"; // guest | not_bought | can_review | reviewed
  if (req.user) {
    if (db.prepare("SELECT 1 FROM product_reviews WHERE product_id = ? AND user_id = ?").get(product.id, req.user.id)) myState = "reviewed";
    else myState = completedOrderWith(product.id, req.user.id) ? "can_review" : "not_bought";
  }

  res.json({
    average: summary.avg,
    count: summary.n,
    breakdown,
    myState,
    reviews: rows.map((r) => ({ author: r.display_name, stars: r.stars, comment: r.comment, createdAt: r.created_at })),
  });
});

router.post("/products/:id/reviews", requireLogin, (req, res) => {
  const product = findActiveProduct(req.params.id);
  const order = completedOrderWith(product.id, req.user.id);
  if (!order) throw new ApiError(403, "Chỉ khách đã nhận hàng (đơn Hoàn thành) mới đánh giá được sản phẩm này.");
  if (db.prepare("SELECT 1 FROM product_reviews WHERE product_id = ? AND user_id = ?").get(product.id, req.user.id)) {
    throw new ApiError(409, "Bạn đã đánh giá sản phẩm này rồi.");
  }
  const stars = Number(req.body.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new ApiError(400, "Hãy chọn từ 1 đến 5 sao.", { field: "stars" });
  const comment = v.cleanText(req.body.comment, { field: "comment", label: "Nhận xét", min: 0, max: 500 });
  db.prepare("INSERT INTO product_reviews (product_id, user_id, order_id, stars, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(product.id, req.user.id, order.id, stars, comment, nowIso());
  res.status(201).json({ ok: true, orderCode: o.orderCode(order.id) });
});

module.exports = router;
