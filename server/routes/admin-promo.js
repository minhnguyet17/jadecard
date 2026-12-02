// ======================================================================
// API QUẢN TRỊ KHUYẾN MÃI — chỉ Admin
//   GET    /api/admin/vouchers                danh sách voucher + số lần đã dùng
//   POST   /api/admin/vouchers                tạo voucher
//   PUT    /api/admin/vouchers/:id            sửa voucher
//   POST   /api/admin/vouchers/:id/active     bật / tắt ({ active })
//   DELETE /api/admin/vouchers/:id            xóa: chỉ khi chưa đơn nào dùng (đã dùng thì tắt)
//   GET / POST / PUT / DELETE /api/admin/promotions[/:id]   banner slider trang chủ
// ======================================================================
const express = require("express");
const { db, nowIso } = require("../db");
const { ApiError } = require("../errors");
const { requireRole } = require("../session");
const { voucherView, normalizeCode } = require("../vouchers");
const { parseVnDateTime } = require("./admin-catalog");
const v = require("../validate");

const router = express.Router();
router.use("/admin", requireRole("admin"));

function wholeNumber(value, { field, label, min, max, optional }) {
  if (optional && String(value ?? "").trim() === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new ApiError(400, `${label} phải là số nguyên từ ${min.toLocaleString("vi-VN")} đến ${max.toLocaleString("vi-VN")}.`, { field });
  }
  return number;
}

function findRow(table, id, label) {
  const rowId = v.toPositiveInt(id);
  const row = rowId && db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(rowId);
  if (!row) throw new ApiError(404, `Không tìm thấy ${label} này.`);
  return row;
}

function readPeriod(body) {
  const startsAt = parseVnDateTime(body.startsAt, "startsAt");
  const endsAt = parseVnDateTime(body.endsAt, "endsAt");
  if (endsAt <= startsAt) throw new ApiError(400, "Thời điểm kết thúc phải sau thời điểm bắt đầu.", { field: "endsAt" });
  return { startsAt, endsAt };
}

// ---------- Voucher ----------
function readVoucher(body) {
  const code = normalizeCode(body.code);
  if (!/^[A-Z0-9]{4,20}$/.test(code)) throw new ApiError(400, "Mã gồm 4–20 chữ cái không dấu hoặc số, viết liền.", { field: "code" });
  const type = body.type === "fixed" ? "fixed" : "percent";
  const value = type === "percent"
    ? wholeNumber(body.value, { field: "value", label: "Phần trăm giảm", min: 1, max: 90 })
    : wholeNumber(body.value, { field: "value", label: "Số tiền giảm", min: 1000, max: 10000000 });
  return {
    code,
    type,
    value,
    description: v.cleanText(body.description, { field: "description", label: "Mô tả", min: 0, max: 200 }),
    maxDiscount: type === "percent" ? wholeNumber(body.maxDiscount, { field: "maxDiscount", label: "Giảm tối đa", min: 1000, max: 10000000, optional: true }) : null,
    minOrder: wholeNumber(body.minOrder ?? 0, { field: "minOrder", label: "Đơn tối thiểu", min: 0, max: 1000000000 }),
    usageLimit: wholeNumber(body.usageLimit, { field: "usageLimit", label: "Tổng lượt dùng", min: 1, max: 1000000, optional: true }),
    perUserLimit: wholeNumber(body.perUserLimit ?? 1, { field: "perUserLimit", label: "Lượt mỗi khách", min: 1, max: 100 }),
    audience: body.audience === "new" ? "new" : "all",
    ...readPeriod(body),
  };
}

function checkUniqueCode(code, exceptId) {
  if (db.prepare("SELECT 1 FROM vouchers WHERE code = ? AND id <> ?").get(code, exceptId || 0)) {
    throw new ApiError(409, `Đã có voucher mã "${code}".`, { field: "code" });
  }
}

router.get("/admin/vouchers", (req, res) => {
  res.json({ vouchers: db.prepare("SELECT * FROM vouchers ORDER BY id DESC").all().map(voucherView), now: nowIso() });
});

router.post("/admin/vouchers", (req, res) => {
  const d = readVoucher(req.body);
  checkUniqueCode(d.code, 0);
  const result = db
    .prepare(
      `INSERT INTO vouchers (code, description, type, value, max_discount, min_order, starts_at, ends_at, usage_limit, per_user_limit, audience, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(d.code, d.description, d.type, d.value, d.maxDiscount, d.minOrder, d.startsAt, d.endsAt, d.usageLimit, d.perUserLimit, d.audience, nowIso());
  res.status(201).json({ voucher: voucherView(findRow("vouchers", result.lastInsertRowid, "voucher")) });
});

router.put("/admin/vouchers/:id", (req, res) => {
  const row = findRow("vouchers", req.params.id, "voucher");
  const d = readVoucher(req.body);
  checkUniqueCode(d.code, row.id);
  // Đã có đơn dùng mã này thì không đổi được mã (đơn cũ lưu voucher_code để đối chiếu)
  const used = voucherView(row).used;
  if (used > 0 && d.code !== row.code) throw new ApiError(400, "Voucher đã được dùng nên không đổi mã được.", { field: "code" });
  if (d.usageLimit !== null && d.usageLimit < used) {
    throw new ApiError(400, `Đã dùng ${used} lượt, tổng lượt không thể nhỏ hơn số đó.`, { field: "usageLimit" });
  }
  db.prepare(
    `UPDATE vouchers SET code = ?, description = ?, type = ?, value = ?, max_discount = ?, min_order = ?, starts_at = ?, ends_at = ?,
       usage_limit = ?, per_user_limit = ?, audience = ? WHERE id = ?`
  ).run(d.code, d.description, d.type, d.value, d.maxDiscount, d.minOrder, d.startsAt, d.endsAt, d.usageLimit, d.perUserLimit, d.audience, row.id);
  res.json({ voucher: voucherView(findRow("vouchers", row.id, "voucher")) });
});

router.post("/admin/vouchers/:id/active", (req, res) => {
  const row = findRow("vouchers", req.params.id, "voucher");
  db.prepare("UPDATE vouchers SET active = ? WHERE id = ?").run(req.body.active === true ? 1 : 0, row.id);
  res.json({ voucher: voucherView(findRow("vouchers", row.id, "voucher")) });
});

router.delete("/admin/vouchers/:id", (req, res) => {
  const row = findRow("vouchers", req.params.id, "voucher");
  if (db.prepare("SELECT 1 FROM orders WHERE voucher_id = ?").get(row.id)) {
    throw new ApiError(409, "Voucher đã có trong đơn hàng nên không xóa được. Hãy tắt voucher.");
  }
  db.prepare("DELETE FROM vouchers WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

// ---------- Banner / sự kiện khuyến mãi ----------
function readPromotion(body) {
  const link = String(body.link || "").trim() || "products.html";
  // Chỉ trang của chính website (chống chèn link lừa đảo / javascript: vào slider)
  if (!/^[a-z0-9-]+\.html(\?[A-Za-z0-9=&_.-]*)?$/.test(link)) throw new ApiError(400, 'Liên kết phải là một trang của website, ví dụ "products.html?sale=1".', { field: "link" });
  const image = String(body.image || "").trim();
  if (!/^(images\/[a-z0-9/_.-]+|\/uploads\/products\/[a-f0-9]+\.(jpg|png|webp))$/i.test(image) || image.includes("..")) {
    throw new ApiError(400, "Ảnh phải là đường dẫn trong thư mục images/ của website.", { field: "image" });
  }
  const voucherCode = normalizeCode(body.voucherCode) || null;
  if (voucherCode && !db.prepare("SELECT 1 FROM vouchers WHERE code = ?").get(voucherCode)) {
    throw new ApiError(400, `Không có voucher mã "${voucherCode}".`, { field: "voucherCode" });
  }
  return {
    title: v.cleanText(body.title, { field: "title", label: "Tiêu đề", min: 3, max: 80 }),
    subtitle: v.cleanText(body.subtitle, { field: "subtitle", label: "Mô tả", min: 0, max: 160 }),
    image,
    link,
    voucherCode,
    sortOrder: wholeNumber(body.sortOrder ?? 0, { field: "sortOrder", label: "Thứ tự", min: 0, max: 99 }),
    ...readPeriod(body),
  };
}

function promotionView(p) {
  return {
    id: p.id, title: p.title, subtitle: p.subtitle, image: p.image, link: p.link, voucherCode: p.voucher_code,
    startsAt: p.starts_at, endsAt: p.ends_at, sortOrder: p.sort_order, active: p.active === 1,
  };
}

router.get("/admin/promotions", (req, res) => {
  res.json({ promotions: db.prepare("SELECT * FROM promotions ORDER BY sort_order, id").all().map(promotionView), now: nowIso() });
});

router.post("/admin/promotions", (req, res) => {
  const d = readPromotion(req.body);
  const result = db
    .prepare(
      `INSERT INTO promotions (title, subtitle, image, link, voucher_code, starts_at, ends_at, sort_order, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(d.title, d.subtitle, d.image, d.link, d.voucherCode, d.startsAt, d.endsAt, d.sortOrder, nowIso());
  res.status(201).json({ promotion: promotionView(findRow("promotions", result.lastInsertRowid, "banner")) });
});

router.put("/admin/promotions/:id", (req, res) => {
  const row = findRow("promotions", req.params.id, "banner");
  const d = readPromotion(req.body);
  db.prepare(
    "UPDATE promotions SET title = ?, subtitle = ?, image = ?, link = ?, voucher_code = ?, starts_at = ?, ends_at = ?, sort_order = ?, active = ? WHERE id = ?"
  ).run(d.title, d.subtitle, d.image, d.link, d.voucherCode, d.startsAt, d.endsAt, d.sortOrder, req.body.active === false ? 0 : 1, row.id);
  res.json({ promotion: promotionView(findRow("promotions", row.id, "banner")) });
});

router.delete("/admin/promotions/:id", (req, res) => {
  const row = findRow("promotions", req.params.id, "banner");
  db.prepare("DELETE FROM promotions WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

module.exports = router;
