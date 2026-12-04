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
  payUrl:
    process.env.VNPAY_URL ||
    "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  returnUrl:
    process.env.VNPAY_RETURN_URL ||
    "http://localhost:5500/api/payments/vnpay/return",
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
    vn.getUTCFullYear() +
    pad(vn.getUTCMonth() + 1) +
    pad(vn.getUTCDate()) +
    pad(vn.getUTCHours()) +
    pad(vn.getUTCMinutes()) +
    pad(vn.getUTCSeconds())
  );
}

// Lỗi dành cho phần chưa cài đặt (giữ lại để route báo "chưa cài đặt" thay vì lỗi 500 nếu sau này
// thêm cổng thanh toán mới).
class NotImplementedError extends Error {}

// Mã hóa giá trị theo kiểu form (giống VNPay): encodeURIComponent rồi đổi dấu cách "%20" thành "+"
function encodeValue(value) {
  return encodeURIComponent(String(value)).replace(/%20/g, "+");
}

// ----------------------------------------------------------------------
// BƯỚC 1: chuỗi dữ liệu để ký
//   params: đối tượng { vnp_Amount: "1000000", vnp_Command: "pay", ... } (giá trị là chuỗi)
//   Trả về: "vnp_Amount=1000000&vnp_Command=pay&..." — tên tăng dần, giá trị mã hóa URL,
//           khoảng trắng thành "+"; bỏ qua vnp_SecureHash và vnp_SecureHashType nếu có.
//   Vì sao sắp xếp? Server và VNPay phải tạo ra CÙNG MỘT chuỗi thì chữ ký mới khớp.
// ----------------------------------------------------------------------
function signData(params) {
  return Object.keys(params)
    .filter((key) => key !== "vnp_SecureHash" && key !== "vnp_SecureHashType")
    .sort()
    .map((key) => key + "=" + encodeValue(params[key]))
    .join("&");
}

// ----------------------------------------------------------------------
// BƯỚC 2: chữ ký HMAC-SHA512 (hex) của chuỗi signData(params) với VNPAY.hashSecret
// ----------------------------------------------------------------------
function sign(params) {
  return crypto
    .createHmac("sha512", VNPAY.hashSecret)
    .update(Buffer.from(signData(params), "utf-8"))
    .digest("hex");
}

// ----------------------------------------------------------------------
// BƯỚC 3: URL chuyển khách sang trang thanh toán VNPay
//   { txnRef, amount (VND), orderInfo, ipAddr, now (Date) } → "https://sandbox.vnpayment.vn/...?...&vnp_SecureHash=..."
//   Lưu ý: vnp_Amount = số tiền × 100 (VNPay tính theo đơn vị nhỏ nhất).
// ----------------------------------------------------------------------
function buildPaymentUrl({ txnRef, amount, orderInfo, ipAddr, now = new Date() }) {
  const expireAt = new Date(now.getTime() + VNPAY.expireMinutes * 60 * 1000);
  const params = {
    vnp_Version: VNPAY.version,
    vnp_Command: "pay",
    vnp_TmnCode: VNPAY.tmnCode,
    vnp_Amount: String(Math.round(amount * 100)),
    vnp_CurrCode: "VND",
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: orderInfo,
    vnp_OrderType: "other",
    vnp_Locale: "vn",
    vnp_ReturnUrl: VNPAY.returnUrl,
    vnp_IpAddr: ipAddr,
    vnp_CreateDate: formatVnDate(now),
    vnp_ExpireDate: formatVnDate(expireAt),
  };
  return VNPAY.payUrl + "?" + signData(params) + "&vnp_SecureHash=" + sign(params);
}

// ----------------------------------------------------------------------
// BƯỚC 4: kiểm tra chữ ký của bộ tham số VNPay gửi về (return URL / IPN)
//   query: đối tượng req.query (có vnp_SecureHash) → true nếu chữ ký đúng
//   So sánh bằng crypto.timingSafeEqual để không lộ thông tin qua thời gian so sánh.
// ----------------------------------------------------------------------
function verifySignature(query) {
  const received = String(query.vnp_SecureHash || "").toLowerCase();
  const expected = sign(query);
  if (received.length !== expected.length) return false; // timingSafeEqual cần 2 chuỗi dài bằng nhau
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

module.exports = {
  VNPAY,
  isConfigured,
  formatVnDate,
  signData,
  sign,
  buildPaymentUrl,
  verifySignature,
  NotImplementedError,
};
