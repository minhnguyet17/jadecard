// ======================================================================
// API TÀI KHOẢN CỦA TÔI (trang account.html)
//   GET  /api/account            thông tin cá nhân + số liệu mua hàng + sản phẩm đã mua
//   PUT  /api/account            sửa SĐT, địa chỉ, khu vực giao hàng mặc định
//   POST /api/account/password   đổi mật khẩu (cần mật khẩu hiện tại); đăng xuất mọi phiên khác
// Tên hiển thị và email không đổi ở đây (tên dùng trong đường dẫn hồ sơ diễn đàn, email là tài khoản).
// ======================================================================
const express = require("express");
const bcrypt = require("bcryptjs");
const { db } = require("../db");
const { ApiError } = require("../errors");
const { requireLogin, endAllSessions, startSession } = require("../session");
const { SHIPPING } = require("../checkout");
const v = require("../validate");

const router = express.Router();
router.use("/account", requireLogin);

router.get("/account", (req, res) => {
  const u = req.user;
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) AS spent,
              COALESCE(SUM(CASE WHEN status IN ('pending', 'confirmed', 'shipping', 'ready') THEN 1 ELSE 0 END), 0) AS open
       FROM orders WHERE user_id = ? AND status <> 'cancelled'`
    )
    .get(u.id);
  // Sản phẩm đã mua (đơn chưa hủy), mới nhất trước, mỗi sản phẩm một lần
  const bought = db
    .prepare(
      `SELECT oi.product_id, oi.name, oi.image, MAX(od.created_at) AS last_at, SUM(oi.quantity) AS quantity,
              MAX(CASE WHEN od.status = 'completed' THEN 1 ELSE 0 END) AS received,
              EXISTS (SELECT 1 FROM product_reviews r WHERE r.product_id = oi.product_id AND r.user_id = od.user_id) AS reviewed
       FROM order_items oi JOIN orders od ON od.id = oi.order_id
       WHERE od.user_id = ? AND od.status <> 'cancelled' AND oi.kind = 'product'
       GROUP BY oi.product_id ORDER BY last_at DESC LIMIT 12`
    )
    .all(u.id);
  res.json({
    account: {
      email: u.email,
      displayName: u.display_name,
      phone: u.phone,
      address: u.address,
      shipRegion: u.ship_region,
      createdAt: u.created_at,
    },
    stats: { orders: stats.orders, spent: stats.spent, open: stats.open },
    bought: bought.map((b) => ({
      productId: b.product_id, name: b.name, image: b.image, quantity: b.quantity, lastAt: b.last_at,
      received: b.received === 1, reviewed: b.reviewed === 1,
    })),
    regions: SHIPPING.regions,
  });
});

router.put("/account", (req, res) => {
  const phone = String(req.body.phone || "").replace(/[\s.]/g, "");
  if (phone && !/^(0|\+84)\d{9}$/.test(phone)) throw new ApiError(400, "Số điện thoại gồm 10 số, bắt đầu bằng 0.", { field: "phone" });
  const address = v.cleanText(req.body.address, { field: "address", label: "Địa chỉ", min: 0, max: 200 });
  if (address && address.length < 10) throw new ApiError(400, "Địa chỉ cần ít nhất 10 ký tự (số nhà, đường, phường, quận...).", { field: "address" });
  const shipRegion = SHIPPING.regions[req.body.shipRegion] ? req.body.shipRegion : "";
  db.prepare("UPDATE users SET phone = ?, address = ?, ship_region = ? WHERE id = ?").run(phone, address, shipRegion, req.user.id);
  res.json({ ok: true });
});

router.post("/account/password", async (req, res) => {
  const current = String(req.body.currentPassword || "");
  if (!(await bcrypt.compare(current, req.user.password_hash))) {
    throw new ApiError(400, "Mật khẩu hiện tại không đúng.", { field: "currentPassword" });
  }
  v.checkPassword(req.body.newPassword, "newPassword");
  if (req.body.newPassword === current) throw new ApiError(400, "Mật khẩu mới phải khác mật khẩu hiện tại.", { field: "newPassword" });
  const hash = await bcrypt.hash(req.body.newPassword, 10);
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, req.user.id);
  // Đăng xuất mọi thiết bị khác (phòng khi mật khẩu cũ đã lộ), giữ phiên đang dùng bằng phiên mới
  endAllSessions(req.user.id);
  startSession(res, req.user.id);
  res.json({ ok: true });
});

module.exports = router;
