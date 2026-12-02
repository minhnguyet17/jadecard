// ======================================================================
// VOUCHER — KIỂM TRA MÃ GIẢM GIÁ VÀ TÍNH TIỀN GIẢM
// Thứ tự kiểm tra (đúng 6 điều đề bài yêu cầu):
//   1. Voucher tồn tại và đang bật
//   2. Còn trong thời gian hiệu lực (starts_at ≤ bây giờ < ends_at)
//   3. Đúng đối tượng sử dụng (audience = new: chỉ khách chưa từng có đơn)
//   4. Đơn đạt giá trị tối thiểu (tính trên tiền SẢN PHẨM CỦA SHOP)
//   5. Còn lượt dùng: tổng (usage_limit) và theo từng tài khoản (per_user_limit)
//   6. Mức giảm: % có trần (max_discount) hoặc số tiền cố định; không vượt quá tiền hàng
// Một lần "dùng" = một đơn chưa hủy có voucher_id. Hủy đơn là trả lại lượt.
// Thẻ ký gửi KHÔNG được giảm: tiền thẻ ký gửi thuộc người bán, shop không tự giảm thay được.
// ======================================================================
const { db, nowIso } = require("./db");
const { ApiError } = require("./errors");

function voucherError(message, code) {
  return new ApiError(400, message, { field: "voucherCode", code });
}

function normalizeCode(code) {
  return String(code || "").trim().toUpperCase();
}

// Số lần đã dùng (đơn chưa hủy). userId có thì chỉ đếm của người đó.
function usageCount(voucherId, userId) {
  const sql = "SELECT COUNT(*) AS n FROM orders WHERE voucher_id = ? AND status <> 'cancelled'" + (userId ? " AND user_id = ?" : "");
  return db.prepare(sql).get(...(userId ? [voucherId, userId] : [voucherId])).n;
}

// Tiền giảm của một voucher trên số tiền hàng (chưa kiểm tra điều kiện)
function discountFor(voucher, amount) {
  let discount = voucher.type === "percent" ? Math.floor((amount * voucher.value) / 100) : voucher.value;
  if (voucher.type === "percent" && voucher.max_discount) discount = Math.min(discount, voucher.max_discount);
  return Math.max(0, Math.min(discount, amount));
}

// Kiểm tra mã cho một khách và số tiền hàng của shop. Đúng → { voucher, discount }; sai → ném lỗi 400.
function evaluateVoucher(rawCode, { userId, shopSubtotal, now = nowIso() }) {
  const code = normalizeCode(rawCode);
  if (!code) throw voucherError("Vui lòng nhập mã giảm giá.", "VOUCHER_EMPTY");

  // 1. Tồn tại, đang bật
  const voucher = db.prepare("SELECT * FROM vouchers WHERE code = ?").get(code);
  if (!voucher || !voucher.active) throw voucherError(`Mã "${code}" không tồn tại hoặc đã ngừng áp dụng.`, "VOUCHER_NOT_FOUND");

  // 2. Thời gian hiệu lực
  if (now < voucher.starts_at) throw voucherError(`Mã "${code}" chưa đến thời gian áp dụng.`, "VOUCHER_NOT_STARTED");
  if (now >= voucher.ends_at) throw voucherError(`Mã "${code}" đã hết hạn.`, "VOUCHER_EXPIRED");

  // 3. Đối tượng sử dụng
  if (voucher.audience === "new") {
    const hasOrder = db.prepare("SELECT 1 FROM orders WHERE user_id = ? AND status <> 'cancelled'").get(userId);
    if (hasOrder) throw voucherError(`Mã "${code}" chỉ dành cho đơn hàng đầu tiên.`, "VOUCHER_AUDIENCE");
  }

  // 4. Điều kiện đơn hàng
  if (shopSubtotal <= 0) throw voucherError("Voucher chỉ áp dụng cho sản phẩm của shop, không áp dụng cho thẻ ký gửi.", "VOUCHER_NO_ELIGIBLE_ITEMS");
  if (shopSubtotal < voucher.min_order) {
    throw voucherError(
      `Mã "${code}" cần tiền sản phẩm của shop từ ${voucher.min_order.toLocaleString("vi-VN")} ₫ (đơn của bạn: ${shopSubtotal.toLocaleString("vi-VN")} ₫).`,
      "VOUCHER_MIN_ORDER"
    );
  }

  // 5. Số lần sử dụng
  if (voucher.usage_limit !== null && usageCount(voucher.id) >= voucher.usage_limit) {
    throw voucherError(`Mã "${code}" đã hết lượt sử dụng.`, "VOUCHER_LIMIT");
  }
  if (usageCount(voucher.id, userId) >= voucher.per_user_limit) {
    throw voucherError(`Bạn đã dùng hết lượt của mã "${code}".`, "VOUCHER_USER_LIMIT");
  }

  // 6. Mức giảm
  return { voucher, discount: discountFor(voucher, shopSubtotal) };
}

// Dữ liệu voucher gửi ra giao diện
function voucherView(v) {
  return {
    id: v.id,
    code: v.code,
    description: v.description,
    type: v.type,
    value: v.value,
    maxDiscount: v.max_discount,
    minOrder: v.min_order,
    startsAt: v.starts_at,
    endsAt: v.ends_at,
    usageLimit: v.usage_limit,
    perUserLimit: v.per_user_limit,
    audience: v.audience,
    active: v.active === 1,
    used: usageCount(v.id),
    label: v.type === "percent"
      ? `Giảm ${v.value}%` + (v.max_discount ? ` (tối đa ${v.max_discount.toLocaleString("vi-VN")} ₫)` : "")
      : `Giảm ${v.value.toLocaleString("vi-VN")} ₫`,
  };
}

module.exports = { evaluateVoucher, discountFor, usageCount, voucherView, normalizeCode };
