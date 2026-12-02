// ======================================================================
// VNPAY SANDBOX — TẠO URL THANH TOÁN VÀ KIỂM TRA CHỮ KÝ
// Tài liệu: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html  (phiên bản API 2.1.0)
// Hướng dẫn làm từng bước: docs/huong-dan-vnpay.md
//
// Luồng:
//   1. Khách đặt đơn chọn VNPay → server gọi buildPaymentUrl() → trình duyệt chuyển sang VNPay.
//   2. Khách trả tiền trên trang VNPay (thẻ test NCB).
//   3. VNPay gửi kết quả về server qua 2 đường (cùng bộ tham số vnp_*):
//        - Return URL: trình duyệt của khách được chuyển về  /api/payments/vnpay/return?vnp_...
//        - IPN:        máy chủ VNPay gọi thẳng              /api/payments/vnpay/ipn?vnp_...
//   4. Server KHÔNG tin tham số nào cho tới khi verifySignature() xác nhận chữ ký đúng.
//
// Chữ ký (vnp_SecureHash) = HMAC-SHA512(khóa bí mật, "chuỗi dữ liệu"), dạng hex.
// "Chuỗi dữ liệu" = các tham số vnp_* (TRỪ vnp_SecureHash, vnp_SecureHashType) sắp xếp theo tên
// tăng dần, mỗi cặp viết "tên=giá trị" với giá trị đã mã hóa URL (khoảng trắng → "+"), nối bằng "&".
// ======================================================================
const crypto = require("node:crypto");
require("./config"); // đọc file .env trước khi lấy VNPAY_TMN_CODE / VNPAY_HASH_SECRET

const VNPAY = {
  tmnCode: process.env.VNPAY_TMN_CODE || "",
  hashSecret: process.env.VNPAY_HASH_SECRET || "",
  payUrl: process.env.VNPAY_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  returnUrl: process.env.VNPAY_RETURN_URL || "http://localhost:5500/api/payments/vnpay/return",
  version: "2.1.0",
  expireMinutes: 15, // khách có 15 phút để trả tiền trên trang VNPay
};

function isConfigured() {
  return Boolean(VNPAY.tmnCode && VNPAY.hashSecret);
}

// Thời gian theo định dạng VNPay: yyyyMMddHHmmss, GIỜ VIỆT NAM (GMT+7). Ví dụ 20261202153045
function formatVnDate(date = new Date()) {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000); // dịch sang giờ VN rồi đọc bằng getUTC*
  const pad = (n) => String(n).padStart(2, "0");
  return (
    vn.getUTCFullYear() + pad(vn.getUTCMonth() + 1) + pad(vn.getUTCDate()) +
    pad(vn.getUTCHours()) + pad(vn.getUTCMinutes()) + pad(vn.getUTCSeconds())
  );
}

// "Ký hiệu cho phần còn thiếu": hàm nào chưa viết sẽ báo lỗi này, server đổi thành thông báo
// "Module VNPay chưa được cài đặt" thay vì sập.
class NotImplementedError extends Error {}

// ----------------------------------------------------------------------
// BƯỚC 1 (sinh viên): chuỗi dữ liệu để ký
//   params: đối tượng { vnp_Amount: "1000000", vnp_Command: "pay", ... } (giá trị là chuỗi)
//   Trả về: "vnp_Amount=1000000&vnp_Command=pay&..." — tên tăng dần, giá trị mã hóa URL,
//           khoảng trắng thành "+"; bỏ qua vnp_SecureHash và vnp_SecureHashType nếu có.
// ----------------------------------------------------------------------
function signData(params) {
  // TODO(sinh viên): xem docs/huong-dan-vnpay.md, Bước 1
  throw new NotImplementedError("signData() chưa được viết");
}

// ----------------------------------------------------------------------
// BƯỚC 2 (sinh viên): chữ ký HMAC-SHA512 (hex) của chuỗi signData(params) với VNPAY.hashSecret
// ----------------------------------------------------------------------
function sign(params) {
  // TODO(sinh viên): xem docs/huong-dan-vnpay.md, Bước 2
  throw new NotImplementedError("sign() chưa được viết");
}

// ----------------------------------------------------------------------
// BƯỚC 3 (sinh viên): URL chuyển khách sang trang thanh toán VNPay
//   { txnRef, amount (VND), orderInfo, ipAddr, now (Date) } → "https://sandbox.vnpayment.vn/...?...&vnp_SecureHash=..."
//   Lưu ý: vnp_Amount = số tiền × 100 (VNPay tính theo đơn vị nhỏ nhất).
// ----------------------------------------------------------------------
function buildPaymentUrl({ txnRef, amount, orderInfo, ipAddr, now = new Date() }) {
  // TODO(sinh viên): xem docs/huong-dan-vnpay.md, Bước 3
  throw new NotImplementedError("buildPaymentUrl() chưa được viết");
}

// ----------------------------------------------------------------------
// BƯỚC 4 (sinh viên): kiểm tra chữ ký của bộ tham số VNPay gửi về (return URL / IPN)
//   query: đối tượng req.query (có vnp_SecureHash) → true nếu chữ ký đúng
//   So sánh bằng crypto.timingSafeEqual để không lộ thông tin qua thời gian so sánh.
// ----------------------------------------------------------------------
function verifySignature(query) {
  // TODO(sinh viên): xem docs/huong-dan-vnpay.md, Bước 4
  throw new NotImplementedError("verifySignature() chưa được viết");
}

module.exports = { VNPAY, isConfigured, formatVnDate, signData, sign, buildPaymentUrl, verifySignature, NotImplementedError };
