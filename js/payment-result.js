// ======================================================================
// KẾT QUẢ THANH TOÁN VNPAY — payment-result.html
// Server (GET /api/payments/vnpay/return) xử lý kết quả rồi chuyển về đây với ?order=DH-00012&code=00.
// Trang này KHÔNG tin "code" trên đường dẫn để báo thành công: nó hỏi lại server trạng thái
// thanh toán thật của đơn (ai cũng có thể tự gõ ?code=00 lên thanh địa chỉ).
// ======================================================================
const resultBox = document.getElementById("payment-result");

// Một vài mã phản hồi VNPay hay gặp (vnp_ResponseCode)
const VNPAY_MESSAGES = {
  "24": "Bạn đã hủy giao dịch trên trang VNPay.",
  "11": "Đã hết thời gian chờ thanh toán.",
  "51": "Tài khoản không đủ số dư.",
  "65": "Tài khoản đã vượt hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng đang bảo trì.",
  "79": "Nhập sai mật khẩu thanh toán quá số lần quy định.",
};

function resultHtml(icon, tone, title, text, actions) {
  return (
    '<span class="icon payment-result__icon payment-result__icon--' + tone + '" aria-hidden="true">' + icon + "</span>" +
    '<h1 class="payment-result__title">' + title + "</h1>" +
    '<p class="payment-result__text">' + text + "</p>" +
    '<div class="payment-result__actions">' + actions + "</div>"
  );
}

async function showResult() {
  const orderCode = getQueryParam("order");
  const code = getQueryParam("code");
  const vnpCode = getQueryParam("vnp");
  const ordersLink = '<a class="btn btn--soft btn--md" href="orders.html">Xem đơn hàng của tôi</a>';

  if (code === "todo") {
    resultBox.innerHTML = resultHtml("construction", "warn", "Module thanh toán đang được xây dựng",
      "Server chưa xử lý được kết quả VNPay (xem docs/huong-dan-vnpay.md, Bước 5). Đơn hàng vẫn được giữ, bạn có thể thanh toán lại sau.", ordersLink);
    return;
  }
  if (!orderCode) {
    const reason = code === "97" ? "Chữ ký dữ liệu không hợp lệ (dữ liệu có thể đã bị sửa)." : "Không tìm thấy giao dịch tương ứng.";
    resultBox.innerHTML = resultHtml("error", "bad", "Không xác nhận được giao dịch", reason, ordersLink);
    return;
  }

  try {
    const order = (await apiGet("/api/payments/orders/" + encodeURIComponent(orderCode))).order;
    if (order.paymentStatus === "paid") {
      resultBox.innerHTML = resultHtml("task_alt", "good", "Thanh toán thành công",
        "Đơn <strong class=\"mono\">" + escapeHtml(order.code) + "</strong> đã thanh toán " + formatVND(order.total) +
        " qua VNPay. Shop sẽ xác nhận và chuẩn bị hàng cho bạn.", ordersLink + '<a class="btn btn--primary btn--md" href="products.html">Tiếp tục mua sắm</a>');
    } else {
      const reason = VNPAY_MESSAGES[vnpCode] || (code === "04" ? "Số tiền giao dịch không khớp với đơn hàng." : "Giao dịch chưa thành công.");
      resultBox.innerHTML = resultHtml("cancel", "bad", "Chưa thanh toán được",
        escapeHtml(reason) + " Đơn <strong class=\"mono\">" + escapeHtml(order.code) + "</strong> vẫn được giữ, bạn có thể thanh toán lại.",
        (order.canPay ? '<button type="button" class="btn btn--primary btn--md" data-pay-order="' + order.id + '">Thanh toán lại</button>' : "") + ordersLink);
    }
  } catch (error) {
    resultBox.innerHTML = loadErrorHtml(error);
  }
}

resultBox.addEventListener("click", async function (event) {
  const button = event.target.closest("[data-pay-order]");
  if (!button) return;
  button.disabled = true;
  try {
    window.location.href = (await apiPost("/api/payments/vnpay/create", { orderId: Number(button.dataset.payOrder) })).payUrl;
  } catch (error) {
    button.disabled = false;
    showToast(error.message);
  }
});

showResult();
