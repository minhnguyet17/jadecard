// ======================================================================
// API THANH TOÁN VNPAY
//   POST /api/payments/vnpay/create   { orderId }  → { payUrl }  (khách đã đăng nhập, đơn của mình)
//   GET  /api/payments/vnpay/return   VNPay chuyển trình duyệt của khách về đây sau khi trả tiền
//   GET  /api/payments/vnpay/ipn      máy chủ VNPay gọi để báo kết quả (cần URL công khai, xem hướng dẫn)
//
// Return URL và IPN dùng CHUNG một hàm xử lý (server/payments.js → handleVnpayResult): hàm đó kiểm
// tra chữ ký, số tiền và chỉ ghi nhận một lần, nên kết quả đến từ đường nào trước cũng đúng.
// Chạy trên máy cá nhân, VNPay không gọi được IPN vào localhost → kết quả được ghi nhận qua Return URL.
// ======================================================================
const express = require("express");
const { ApiError } = require("../errors");
const { requireLogin } = require("../session");
const o = require("../orders");
const vnpay = require("../vnpay");
const p = require("../payments");

const router = express.Router();

router.post("/payments/vnpay/create", requireLogin, (req, res) => {
  const order = o.findOrder(req.body.orderId);
  const { payUrl } = p.createVnpayPayment(order, req.user, p.clientIp(req));
  res.json({ payUrl });
});

// Gọi handleVnpayResult; nếu module chưa cài đặt (NotImplementedError) thì báo rõ thay vì lỗi 500
function runHandler(query) {
  try {
    return p.handleVnpayResult(query);
  } catch (error) {
    if (error instanceof vnpay.NotImplementedError) return { ...p.IPN.unknown, notImplemented: true };
    throw error;
  }
}

router.get("/payments/vnpay/return", (req, res) => {
  const result = runHandler(req.query);
  // Trang kết quả tự hỏi server trạng thái đơn, không tin tham số trên đường dẫn
  const params = new URLSearchParams();
  if (result.orderId) params.set("order", o.orderCode(result.orderId));
  params.set("code", result.notImplemented ? "todo" : result.RspCode);
  if (req.query.vnp_ResponseCode) params.set("vnp", String(req.query.vnp_ResponseCode).slice(0, 2));
  res.redirect("/payment-result.html?" + params.toString());
});

router.get("/payments/vnpay/ipn", (req, res) => {
  const { RspCode, Message } = runHandler(req.query);
  res.json({ RspCode, Message }); // VNPay chỉ đọc 2 trường này
});

// Trạng thái thanh toán của đơn (trang kết quả dùng)
router.get("/payments/orders/:id", requireLogin, (req, res) => {
  const order = o.findOrder(req.params.id);
  if (order.user_id !== req.user.id) throw new ApiError(403, "Bạn chỉ xem được đơn hàng của chính mình.");
  res.json({ order: o.orderView(order, false) });
});

module.exports = router;
