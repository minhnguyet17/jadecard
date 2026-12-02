# Báo cáo kiểm thử — Bổ sung theo quy định đồ án TMĐT (Admin, Voucher, Khuyến mãi, Thanh toán, Bảo mật)

- **Ngày kiểm thử:** 30/11/2026 (Admin, danh mục trong CSDL) và 02/12/2026 (voucher, phí ship, flash sale, đánh giá, tài khoản, CSRF, khung VNPay)
- **Cách chạy:**
  - **API:** `npm test` chạy `tests/api.test.js` và `tests/payment.test.js` (CSDL tạm có dữ liệu mẫu, chạy xong tự xóa).
  - **Giao diện:** Chrome headless qua DevTools Protocol: đăng nhập, mở trang, thao tác (thêm giỏ, nhập voucher, đặt hàng), chụp ảnh ở 1280px và 390px; ghi lỗi JavaScript và kiểm tra tràn ngang (`scrollWidth`).
- **Kết quả tổng:** **43/43 ca API đạt**; 7 ca VNPay (PAY-01 → PAY-07) ở trạng thái `todo` chờ sinh viên cài đặt phần lõi. Bộ test VNPay đã được kiểm chứng: với một bản cài đặt đúng chuẩn VNPay (dùng tạm, không đưa vào dự án) cả 7 ca đều đạt. Giao diện: không lỗi JavaScript, không tràn ngang ở 1280px và 390px trên 12 trang kiểm tra.

Loại ca: **CN** chức năng đúng · **DL** dữ liệu sai / biên · **BM** bảo mật / truy cập trái phép · **GH** giới hạn.

## 1. Kiểm thử API (tự động)

| Mã | Chức năng | Loại | Nội dung kiểm tra | Kết quả |
|---|---|---|---|---|
| API-33 | Admin CRUD sản phẩm | CN + DL + BM | Thành viên gọi API quản trị → 403, khách → 401; giá 0, giá gốc ≤ giá bán, đường dẫn ảnh `../server/db.js`, thẻ lẻ thiếu số thẻ → báo đúng ô; thêm có giá gốc → giảm 13%; sửa → `products.js` đổi ngay; ẩn → khách không đặt được và không còn trong `products.js`; sản phẩm đã có trong đơn → không xóa được (409) | ✅ |
| API-34 | Danh mục, bộ thẻ | CN + DL | Trùng tên danh mục (không phân biệt hoa thường) → 409; mã bộ có khoảng trắng → lỗi; danh mục / bộ còn sản phẩm → không xóa (409) | ✅ |
| API-35 | Người dùng, Dashboard | CN + BM | Tìm theo tên; ký tự `%` không phải ký tự đại diện; Admin không tự khóa mình; vai trò lạ bị từ chối; khóa tài khoản → người đó bị đăng xuất ngay; doanh thu Dashboard = tổng đơn Hoàn thành; số đơn đúng; biểu đồ đủ 7 ngày | ✅ |
| API-36 | CSRF | BM | Thiếu header `X-CSRF-Token` → 403 `CSRF`; mã sai → 403; có header nhưng không có cookie → 403; Origin của trang lạ → 403 `CSRF_ORIGIN`; đúng mã + đúng Origin → 200 | ✅ |
| API-37 | Phí ship | CN + DL | TP.HCM 20.000 ₫; tỉnh khác 35.000 ₫; thiếu khu vực → báo ô `shipRegion`; nhận tại cửa hàng 0 ₫; tiền hàng ≥ 1.000.000 ₫ → miễn phí; chưa đăng nhập → 401 | ✅ |
| API-38 | Voucher (6 điều kiện) | CN + DL + GH | Mã không tồn tại; hết hạn; đơn dưới mức tối thiểu; mã viết thường vẫn nhận; 10% có trần; 15% bị chặn ở trần 300.000 ₫; giỏ chỉ có thẻ ký gửi → không giảm; mã khách mới với khách đã có đơn → từ chối, khách chưa có đơn → giảm 50.000 ₫; đặt hàng lưu mã + tiền giảm + tổng đúng; mỗi khách 1 lượt; **hủy đơn trả lại lượt**; hết tổng lượt; Admin tắt → như không tồn tại | ✅ |
| API-39 | Admin voucher, banner | DL + BM | Mã có dấu / khoảng trắng, % > 90, kết thúc trước bắt đầu → lỗi đúng ô; giờ nhập theo giờ VN lưu đúng UTC; trùng mã → 409; mã chưa tới ngày → `VOUCHER_NOT_STARTED`; voucher đã dùng không xóa được; banner link `javascript:` hoặc web ngoài → bị chặn; mã voucher kèm banner phải tồn tại; banner tắt → không hiện công khai; voucher hết hạn không có trong danh sách công khai | ✅ |
| API-40 | Flash sale | CN | Còn hạn → bán giá giảm; hết hạn → tự về giá gốc (cả lúc tính tiền đặt hàng); `products.js` có `saleEndsAt` | ✅ |
| API-41 | Đánh giá sản phẩm | CN + BM + DL | Chưa mua → 403 và `myState = not_bought`; khách → `guest`; mua và nhận hàng → `can_review`; 6 sao → lỗi; đánh giá được 1 lần (lần 2 → 409); điểm trung bình và số lượt đúng; không lộ email; `products.js` có `ratingCount` | ✅ |
| API-42 | Tài khoản của tôi | CN + DL + BM | SĐT sai, địa chỉ quá ngắn → lỗi đúng ô; lưu và đọc lại đúng; khách → 401; đổi mật khẩu sai mật khẩu cũ / mật khẩu mới ngắn → lỗi; đổi xong phiên hiện tại vẫn dùng, **thiết bị khác bị đăng xuất**, đăng nhập bằng mật khẩu mới được | ✅ |
| API-43 | Khung VNPay | BM + CN | Đơn VNPay có `canPay`; người khác tạo thanh toán đơn của mình → 403; đơn COD → 400; chưa cấu hình khóa → `VNPAY_NOT_CONFIGURED`; **Admin không xác nhận được đơn VNPay chưa trả tiền**; người khác xem trạng thái thanh toán → 403 | ✅ |
| PAY-01 → PAY-07 | Lõi VNPay (sinh viên) | CN + BM | Chuỗi ký, chữ ký HMAC-SHA512, URL thanh toán (×100, giờ VN, hạn 15 phút), kiểm tra chữ ký, IPN thành công / gọi lại lần 2, giả mạo (97 / 04 / 01), khách hủy (24) | ⏳ todo |

## 2. Kiểm thử giao diện (Chrome headless)

| Mã | Thao tác | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| UI-T01 | Mở `admin.html`, `admin-products.html`, `admin-users.html`, `admin-vouchers.html`, `admin-orders.html` bằng Admin (1280px và 390px) | Thanh tab quản trị, bảng dữ liệu cuộn ngang bên trong khung trên điện thoại, không tràn trang | ✅ |
| UI-T02 | Mở hộp thoại sửa sản phẩm #7 trên điện thoại | Form điền đúng dữ liệu, cuộn được bên trong hộp thoại | ✅ |
| UI-T03 | Tạo sản phẩm tên `<img src=x onerror=...>` rồi mở trang Sản phẩm và Chi tiết | Mã hiện dưới dạng chữ, **không chạy** (`window.__xss` không được đặt) | ✅ |
| UI-T04 | Trang chủ | Slider sự kiện (1 banner mỗi lần, có nút trước / sau, chấm), mục Flash sale có đồng hồ, Bán chạy, Đã xem | ✅ (sau khi sửa lỗi #4) |
| UI-T05 | `products.html?sale=1` | Chỉ hiện sản phẩm đang giảm giá; danh mục trong bộ lọc tạo từ dữ liệu | ✅ |
| UI-T06 | Chi tiết sản phẩm #12 | Giá giảm + giá gốc gạch + −9%, đồng hồ flash sale, phí ship lấy từ server, khu đánh giá, sản phẩm liên quan cùng bộ | ✅ (sau khi sửa lỗi #6) |
| UI-T07 | Giỏ hàng: 3 pack + 1 thẻ, mã JADE10 | Giảm 100.000 ₫ (10% bị chặn ở trần), miễn phí ship, gợi ý mã đang có, mục "Thường được mua kèm" | ✅ |
| UI-T08 | Đặt hàng VNPay khi server chưa cấu hình VNPay | Đơn vẫn được tạo, chuyển về `orders.html` với cảnh báo và nút "Thanh toán VNPay" | ✅ |
| UI-T09 | `account.html` | Thông tin, form SĐT / địa chỉ, đổi mật khẩu, sản phẩm đã mua | ✅ |
| UI-T10 | `payment-result.html?code=todo` | Báo "Module thanh toán đang được xây dựng", có link đơn hàng | ✅ |

## 3. Lỗi phát hiện và đã sửa

| # | Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|---|
| 1 | Clone repo về chạy `npm start` thì server dừng ngay | Dòng `data/` trong `.gitignore` bỏ qua cả `js/data/`, nên `products.js` chưa từng lên GitHub | Đổi thành `/data/`; dựng lại dữ liệu; sau đó chuyển sản phẩm vào CSDL |
| 2 | Sau lần chạy lỗi đầu tiên, CSDL không có tài khoản nào | File CSDL được tạo trước khi server dừng; lần sau thấy file đã có nên bỏ qua dữ liệu mẫu | Nạp dữ liệu mẫu khi bảng `users` trống, không chỉ khi file mới tạo |
| 3 | XSS lưu trữ qua tên / mô tả sản phẩm | Khi Admin sửa được sản phẩm, các trang chèn tên sản phẩm thẳng vào HTML | Dùng `escapeHtml()` ở thẻ sản phẩm, chi tiết, giỏ hàng; kiểm tra lại bằng UI-T03 |
| 4 | Slider hiện cả 3 banner một lúc; dòng "Giảm giá −0 ₫" hiện khi không có voucher | `display: grid / flex` của component đè thuộc tính `hidden` | Quy tắc chung `[hidden] { display: none !important; }` |
| 5 | Form sản phẩm không điền được ô Tên | `form.name` là thuộc tính của thẻ `<form>`, không phải ô `name` | Dùng `form.elements.name` |
| 6 | Khu đánh giá trên trang chi tiết bị co lại và lệch giữa | Lớp `.stack` có `margin-inline: auto` nên khối co theo nội dung | Lớp riêng `.detail-section` rộng hết khung |
| 7 | Ô KPI tiền bị cắt chữ trên điện thoại; nhãn ngày cuối biểu đồ chồng nhãn trước | Ô hẹp + `text-overflow: ellipsis`; nhãn cuối luôn được vẽ | Cho số xuống dòng; chỉ vẽ nhãn cuối khi đủ khoảng cách |
| 8 | Giá Pikachu ex lệch với câu "lá 6,27 triệu" trên trang chủ | Dữ liệu dựng lại dùng giá TCGdex mới | Giữ giá gốc 6.270.000 ₫ |
