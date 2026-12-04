// ======================================================================
// NGHIỆP VỤ THANH TOÁN ONLINE (VNPay) — dùng bởi server/routes/payments.js
//   createVnpayPayment(): tạo giao dịch mới cho một đơn và trả về URL sang VNPay   (đã viết sẵn)
//   handleVnpayResult():  xử lý kết quả VNPay gửi về (return URL và IPN dùng chung) (SINH VIÊN VIẾT)
//
// Trạng thái:
//   payment_transactions.status: pending → success | failed     (mỗi lần bấm thanh toán là 1 dòng)
//   orders.payment_status:       unpaid  → paid                  (chỉ khi có giao dịch success)
// ======================================================================
const { db, transaction, nowIso } = require("./db");
const { ApiError } = require("./errors");
const vnpay = require("./vnpay");
const o = require("./orders");

// Mã IPN VNPay quy định (server phải trả JSON { RspCode, Message })
const IPN = {
  ok: { RspCode: "00", Message: "Confirm Success" },
  notFound: { RspCode: "01", Message: "Order not found" },
  alreadyConfirmed: { RspCode: "02", Message: "Order already confirmed" },
  invalidAmount: { RspCode: "04", Message: "Invalid amount" },
  invalidSignature: { RspCode: "97", Message: "Invalid signature" },
  unknown: { RspCode: "99", Message: "Unknown error" },
};

// Mã giao dịch gửi sang VNPay: duy nhất, chỉ chữ và số. Ví dụ "JC12T1KQ3X9Z"
function newTxnRef(orderId) {
  return "JC" + orderId + "T" + Date.now().toString(36).toUpperCase();
}

// Địa chỉ IP của khách theo yêu cầu VNPay (IPv4). Chạy trên máy cá nhân thì là 127.0.0.1.
function clientIp(req) {
  const ip = String(req.ip || "").replace(/^::ffff:/, "");
  return !ip || ip === "::1" ? "127.0.0.1" : ip;
}

// ---------- Tạo giao dịch thanh toán cho đơn của chính mình ----------
function createVnpayPayment(order, user, ipAddr) {
  if (order.user_id !== user.id) throw new ApiError(403, "Bạn chỉ thanh toán được đơn hàng của chính mình.");
  if (order.payment !== "vnpay") throw new ApiError(400, "Đơn này không chọn thanh toán VNPay.");
  if (order.payment_status === "paid") throw new ApiError(409, "Đơn đã được thanh toán.");
  if (order.status === "cancelled" || order.status === "completed") throw new ApiError(400, "Đơn đã kết thúc, không thanh toán được nữa.");
  if (!vnpay.isConfigured()) {
    throw new ApiError(503, "Cửa hàng chưa cấu hình VNPay (thiếu VNPAY_TMN_CODE / VNPAY_HASH_SECRET trong .env).", { code: "VNPAY_NOT_CONFIGURED" });
  }

  const txnRef = newTxnRef(order.id);
  let payUrl;
  try {
    payUrl = vnpay.buildPaymentUrl({ txnRef, amount: order.total, orderInfo: "Thanh toan don hang " + o.orderCode(order.id), ipAddr });
  } catch (error) {
    if (error instanceof vnpay.NotImplementedError) {
      throw new ApiError(501, "Module thanh toán VNPay đang được xây dựng (xem docs/huong-dan-vnpay.md).", { code: "VNPAY_NOT_IMPLEMENTED" });
    }
    throw error;
  }
  const now = nowIso();
  db.prepare("INSERT INTO payment_transactions (order_id, provider, txn_ref, amount, status, created_at, updated_at) VALUES (?, 'vnpay', ?, ?, 'pending', ?, ?)")
    .run(order.id, txnRef, order.total, now, now);
  return { payUrl, txnRef };
}

// ----------------------------------------------------------------------
// Xử lý bộ tham số VNPay gửi về (req.query của return URL hoặc IPN)
// Trả về: { ...một mã trong IPN, orderId (nếu tìm được), success (true nếu đã thanh toán) }
// Các bước (giải thích: docs/huong-dan-vnpay.md, Bước 5):
//   1. Chữ ký sai (vnpay.verifySignature)                  → IPN.invalidSignature
//   2. Không có giao dịch txn_ref = vnp_TxnRef              → IPN.notFound
//   3. vnp_Amount / 100 khác amount đã lưu                  → IPN.invalidAmount
//   4. Giao dịch đã xử lý rồi (status khác 'pending')        → IPN.alreadyConfirmed (không xử lý lần 2)
//   5. vnp_ResponseCode === "00" và vnp_TransactionStatus === "00":
//        giao dịch → success; đơn → payment_status 'paid', paid_at
//      ngược lại: giao dịch → failed (đơn vẫn unpaid, khách thanh toán lại được)
//      Lưu response_code, transaction_no, bank_code, pay_date. Làm trong transaction().
//   6. Trả IPN.ok
// ----------------------------------------------------------------------
function handleVnpayResult(query) {
  // 1. Không tin bất kỳ tham số nào khi chữ ký sai (có thể bị sửa trên thanh địa chỉ)
  if (!vnpay.verifySignature(query)) return { ...IPN.invalidSignature };

  // 2. Giao dịch phải do chính server tạo ra trước đó
  const txn = db.prepare("SELECT * FROM payment_transactions WHERE txn_ref = ?").get(String(query.vnp_TxnRef || ""));
  if (!txn) return { ...IPN.notFound };
  const orderId = txn.order_id;

  // 3. Số tiền VNPay báo (× 100) phải khớp số tiền đã lưu lúc tạo giao dịch
  if (Number(query.vnp_Amount) / 100 !== txn.amount) return { ...IPN.invalidAmount, orderId };

  // 4. Mỗi giao dịch chỉ ghi nhận MỘT lần (IPN có thể gọi lại; return URL và IPN cùng gọi hàm này)
  if (txn.status !== "pending") return { ...IPN.alreadyConfirmed, orderId, success: txn.status === "success" };

  // 5. Ghi kết quả. Thành công chỉ khi CẢ HAI mã đều "00"
  const success = query.vnp_ResponseCode === "00" && query.vnp_TransactionStatus === "00";
  const now = nowIso();
  transaction(() => {
    db.prepare(
      "UPDATE payment_transactions SET status = ?, response_code = ?, transaction_no = ?, bank_code = ?, pay_date = ?, updated_at = ? WHERE id = ? AND status = 'pending'"
    ).run(
      success ? "success" : "failed",
      String(query.vnp_ResponseCode || ""),
      String(query.vnp_TransactionNo || ""),
      String(query.vnp_BankCode || ""),
      String(query.vnp_PayDate || ""),
      now,
      txn.id
    );
    if (success) {
      // Đơn đã trả rồi (hiếm: khách trả 2 lần) thì giữ nguyên thời điểm trả đầu tiên
      db.prepare("UPDATE orders SET payment_status = 'paid', paid_at = COALESCE(paid_at, ?), updated_at = ? WHERE id = ?").run(now, now, orderId);
    }
    // Thất bại (khách hủy mã 24, hết hạn...): KHÔNG đổi đơn → vẫn 'unpaid', khách bấm "Thanh toán lại"
  });

  // 6. Báo VNPay đã nhận kết quả
  return { ...IPN.ok, orderId, success };
}

module.exports = { IPN, createVnpayPayment, handleVnpayResult, clientIp, newTxnRef };
