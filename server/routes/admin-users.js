// ======================================================================
// API QUẢN TRỊ NGƯỜI DÙNG VÀ DASHBOARD — chỉ Admin
//   GET  /api/admin/users?q=&role=      danh sách tài khoản (tìm theo tên / email)
//   POST /api/admin/users/:id           đổi vai trò { role } hoặc khóa / mở khóa { banned }
//   GET  /api/admin/dashboard           số liệu tổng quan cho trang admin.html
// Quy ước doanh thu: chỉ tính đơn "Hoàn thành" (khách đã nhận hàng, tiền đã về).
// ======================================================================
const express = require("express");
const { db } = require("../db");
const { ApiError } = require("../errors");
const { requireRole, endAllSessions } = require("../session");
const o = require("../orders");
const v = require("../validate");

const router = express.Router();
router.use("/admin", requireRole("admin"));

const ROLES = { member: "Thành viên", mod: "Mod", admin: "Admin" };

// ---------- Người dùng ----------
router.get("/admin/users", (req, res) => {
  const where = [];
  const params = [];
  const q = String(req.query.q || "").trim().slice(0, 60);
  if (q) {
    where.push("(u.display_name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')");
    const like = "%" + q.replace(/[\\%_]/g, (ch) => "\\" + ch) + "%"; // tìm đúng chữ, không coi % _ là ký tự đại diện
    params.push(like, like);
  }
  if (ROLES[req.query.role]) {
    where.push("u.role = ?");
    params.push(req.query.role);
  }
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.role, u.banned, u.email_verified, u.post_count, u.created_at,
              (SELECT COUNT(*) FROM orders od WHERE od.user_id = u.id AND od.status <> 'cancelled') AS order_count,
              (SELECT COALESCE(SUM(od.total), 0) FROM orders od WHERE od.user_id = u.id AND od.status = 'completed') AS spent
       FROM users u ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY u.id LIMIT 200`
    )
    .all(...params);
  res.json({
    users: rows.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.display_name,
      role: u.role,
      roleLabel: ROLES[u.role],
      banned: u.banned === 1,
      emailVerified: u.email_verified === 1,
      postCount: u.post_count,
      orderCount: u.order_count,
      spent: u.spent,
      createdAt: u.created_at,
      isMe: u.id === req.user.id,
    })),
    roles: ROLES,
  });
});

router.post("/admin/users/:id", (req, res) => {
  const id = v.toPositiveInt(req.params.id);
  const user = id && db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  if (!user) throw new ApiError(404, "Không tìm thấy tài khoản này.");
  // Tự hạ quyền / tự khóa mình thì shop có thể mất Admin cuối cùng
  if (user.id === req.user.id) throw new ApiError(400, "Không tự đổi vai trò hoặc tự khóa tài khoản của chính mình.");

  if (req.body.role !== undefined) {
    if (!ROLES[req.body.role]) throw new ApiError(400, "Vai trò không hợp lệ.", { field: "role" });
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(req.body.role, user.id);
  }
  if (req.body.banned !== undefined) {
    const banned = req.body.banned === true;
    db.prepare("UPDATE users SET banned = ? WHERE id = ?").run(banned ? 1 : 0, user.id);
    if (banned) endAllSessions(user.id); // đăng xuất ngay trên mọi thiết bị
  }
  res.json({ ok: true });
});

// ---------- Dashboard ----------
// Ngày theo giờ Việt Nam (UTC+7) của một thời điểm ISO, dạng "2026-11-30"
const VN_DAY = "date(created_at, '+7 hours')";

router.get("/admin/dashboard", (req, res) => {
  const days = [7, 14, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 14;
  const one = (sql, ...params) => db.prepare(sql).get(...params);

  const revenue = one("SELECT COALESCE(SUM(total), 0) AS total, COUNT(*) AS n FROM orders WHERE status = 'completed'");
  const pipeline = one("SELECT COALESCE(SUM(total), 0) AS total FROM orders WHERE status IN ('confirmed', 'shipping', 'ready')");
  const orderCount = one("SELECT COUNT(*) AS n FROM orders").n;
  const customers = one("SELECT COUNT(*) AS n FROM users WHERE role = 'member' AND banned = 0").n;
  const buyers = one("SELECT COUNT(DISTINCT user_id) AS n FROM orders WHERE status <> 'cancelled'").n;

  const statusCounts = {};
  for (const row of db.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status").all()) statusCounts[row.status] = row.n;

  // Doanh thu từng ngày (đơn hoàn thành, theo ngày đặt) trong N ngày gần nhất, ngày không có đơn = 0
  const byDay = {};
  for (const row of db
    .prepare(`SELECT ${VN_DAY} AS day, SUM(total) AS total, COUNT(*) AS n FROM orders
              WHERE status = 'completed' AND ${VN_DAY} >= date('now', '+7 hours', ?) GROUP BY day`)
    .all(`-${days - 1} days`)) {
    byDay[row.day] = row;
  }
  const revenueByDay = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.now() + 7 * 3600 * 1000 - i * 86400 * 1000).toISOString().slice(0, 10);
    revenueByDay.push({ day, total: byDay[day] ? byDay[day].total : 0, orders: byDay[day] ? byDay[day].n : 0 });
  }

  // Bán chạy: cả sản phẩm của shop và thẻ ký gửi, trừ đơn đã hủy
  const bestSellers = db
    .prepare(
      `SELECT oi.kind, oi.product_id, oi.name, oi.image, SUM(oi.quantity) AS quantity, SUM(oi.price * oi.quantity) AS revenue
       FROM order_items oi JOIN orders od ON od.id = oi.order_id
       WHERE od.status <> 'cancelled'
       GROUP BY CASE WHEN oi.kind = 'product' THEN 'p' || oi.product_id ELSE 'l' || oi.listing_id END
       ORDER BY quantity DESC, revenue DESC LIMIT 5`
    )
    .all()
    .map((r) => ({ kind: r.kind, productId: r.product_id, name: r.name, image: r.image, quantity: r.quantity, revenue: r.revenue }));

  // Chờ giao: đơn đã xác nhận nhưng khách chưa nhận
  const awaiting = db
    .prepare(
      `SELECT oi.name, oi.image, oi.quantity, od.id AS order_id, od.status, od.delivery
       FROM order_items oi JOIN orders od ON od.id = oi.order_id
       WHERE od.status IN ('confirmed', 'shipping', 'ready') ORDER BY od.id LIMIT 20`
    )
    .all()
    .map((r) => ({ name: r.name, image: r.image, quantity: r.quantity, orderCode: o.orderCode(r.order_id), statusLabel: o.STATUS_LABELS[r.status] }));

  const lowStock = db
    .prepare(
      `SELECT p.id, p.name, st.stock FROM products p JOIN product_stock st ON st.product_id = p.id
       JOIN categories c ON c.id = p.category_id
       WHERE p.active = 1 AND c.kind = 'sealed' AND st.stock <= 5 ORDER BY st.stock, p.id`
    )
    .all();

  res.json({
    kpi: {
      revenue: revenue.total,
      completedOrders: revenue.n,
      pipelineRevenue: pipeline.total,
      orderCount,
      pendingOrders: statusCounts.pending || 0,
      awaitingDelivery: (statusCounts.confirmed || 0) + (statusCounts.shipping || 0) + (statusCounts.ready || 0),
      customers,
      buyers,
    },
    statusCounts,
    statusLabels: o.STATUS_LABELS,
    days,
    revenueByDay,
    bestSellers,
    awaiting,
    lowStock,
  });
});

module.exports = router;
