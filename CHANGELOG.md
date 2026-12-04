# Change Log

Ghi lại các thay đổi lớn sau khi đã chốt phạm vi (theo quy định đồ án) và tác động của chúng.
Các giai đoạn trước (Buổi 2, Buổi 3, Cộng đồng đợt 1–2) xem README.md mục 6 và AI_USAGE_LOG.md.

## 04/12/2026: Hoàn tất thanh toán VNPay

| Thay đổi | Lý do | Tác động |
|---|---|---|
| Cài đặt phần lõi VNPay: `signData`, `sign`, `buildPaymentUrl`, `verifySignature` (`server/vnpay.js`) và `handleVnpayResult` (`server/payments.js`). AI viết, xem AI_USAGE_LOG.md lần 13 | Hoàn thành phương thức thanh toán online bắt buộc | Bật 7 test PAY-01 → PAY-07: `npm test` = 50/50 đạt. Cần điền `VNPAY_*` (trên máy: `.env`; trên Render: Environment) để chạy thật |

## 02/12/2026: Bổ sung chức năng bắt buộc theo "Quy định đồ án nhóm, môn Phát triển ứng dụng TMĐT"

| Thay đổi | Lý do | Tác động |
|---|---|---|
| Thêm bảng `vouchers`, `promotions`, `product_reviews`, `payment_transactions`; bảng `orders` thêm `voucher_id`, `voucher_code`, `discount`, `ship_region`, `paid_at`, cho phép `payment = 'vnpay'` | Đề bắt buộc Voucher, Payment, Product review; cần lưu đúng tiền giảm và trạng thái thanh toán | `server/migrate.js` tự nâng cấp CSDL cũ khi khởi động (dựng lại bảng `orders` giữ nguyên dữ liệu), không cần `db:reset` |
| Phí ship cố định 30.000 ₫ → theo khu vực (TP.HCM 20.000 ₫, tỉnh khác 35.000 ₫), miễn phí từ 1.000.000 ₫ | Đề yêu cầu "tính phí"; quy tắc theo khu vực sát thực tế hơn | Đơn mới cần chọn khu vực khi giao hàng; bài test API-24 cập nhật số tiền mong đợi; đơn cũ giữ phí đã lưu |
| Tính tiền đơn gom về một chỗ `server/checkout.js`; thêm API xem trước `POST /api/checkout/quote` | Voucher và phí ship phức tạp hơn, không để trình duyệt tự tính | Giỏ hàng hiện số do server tính (khi đã đăng nhập) |
| Chống CSRF (cookie `csrf` + header `X-CSRF-Token`, kiểm tra Origin) | Đề yêu cầu xử lý CSRF | Mọi POST/PUT/DELETE phải qua `apiRequest()` trong `js/api.js`; client của bộ test cũng gửi mã |
| Flash sale: cột `products.sale_ends_at` | Đề yêu cầu "slider / flash sale" trên trang chủ | Hết hạn giảm giá thì tự về giá gốc |
| Khung thanh toán VNPay (phần lõi hoàn tất ngày 04/12/2026, xem mục trên) | Đề bắt buộc ≥ 1 phương thức thanh toán online | Admin chỉ xác nhận đơn VNPay đã trả tiền |
| Trang mới: `account.html`, `payment-result.html`, `admin-vouchers.html` | Đề yêu cầu khách sửa thông tin cá nhân; Admin quản lý voucher / khuyến mãi | |

## 30/11/2026: Sản phẩm chuyển vào CSDL, khu quản trị

| Thay đổi | Lý do | Tác động |
|---|---|---|
| Sản phẩm từ file `js/data/products.js` → bảng `products`, `categories`, `card_sets` (+ `product_stock` có sẵn) | Đề bắt buộc Admin quản lý Product / Category / Nhóm sản phẩm; file gốc cũng chưa từng được đưa lên GitHub (lỗi `.gitignore`) | `js/data/products.js` nay do server sinh ra từ CSDL: **mọi trang cần chạy server** (trước đây trang cửa hàng mở trực tiếp được). Dữ liệu mẫu dựng lại, ghi chú nguồn ở đầu `server/seed-products.js` |
| Trang `admin.html` (Dashboard), `admin-products.html`, `admin-users.html`, thanh tab quản trị chung | Đề bắt buộc Dashboard và quản lý User | |
| `.gitignore`: `data/` → `/data/` | Dòng cũ bỏ qua nhầm `js/data/` | |
| Nạp dữ liệu mẫu khi bảng `users` trống (không chỉ khi tạo file CSDL mới) | Lần chạy bị dừng giữa chừng để lại CSDL rỗng | |
