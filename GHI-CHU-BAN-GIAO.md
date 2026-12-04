# Bàn giao JadeCard (04/12/2026)

> **Đọc hết file này là đủ để làm tiếp.** Phần A viết cho bạn (không cần biết kỹ thuật).
> Phần B viết cho trợ lý AI (Claude Code hoặc AI bạn dùng): mở AI trong thư mục dự án và gõ
> *"Đọc GHI-CHU-BAN-GIAO.md rồi hướng dẫn tôi làm Phần A từng bước"*.

---

## PHẦN A: Dành cho bạn

### Đã xong

- **Toàn bộ code của website**, gồm cả thanh toán VNPay. Bộ kiểm thử tự động cho **50/50 ca đạt**.
- **Tài liệu dự án:** README, CHANGELOG, báo cáo kiểm thử, phân tích đối thủ, nhật ký dùng AI.
- **Bài thuyết trình 17 slide** có ghi chú lời nói: `docs/thuyet-trinh/JadeCard-thuyet-trinh.pptx`.
- **Website online:** https://jadecard.onrender.com. Bản này đang chạy trên tài khoản Render của người bàn giao: bạn không sửa được cấu hình và nó có thể bị tắt, nên làm bước 3 để có bản của riêng bạn.

### Việc còn lại (làm theo thứ tự)

| # | Việc | Thời gian | Kết quả cần có |
|---|---|---|---|
| 1 | Chạy web trên máy | 15 phút | Mở được http://localhost:5500 |
| 2 | Đăng ký VNPay sandbox | 10 phút + chờ email | Có Mã website và Chuỗi bí mật |
| 3 | Đưa web lên Render bằng tài khoản của bạn | 15 phút | Link `https://….onrender.com` của bạn |
| 4 | Thử thanh toán và chụp màn hình | 20 phút | Ảnh có ngày giờ cho báo cáo |
| 5 | Điền slide | 10 phút | Không còn chỗ `[...]` |
| 6 | Viết báo cáo Word | 1–2 ngày | File `NhomXYZ.docx` |
| 7 | Chuẩn bị bảo vệ | 1 buổi | Demo trơn tru dưới 1 phút mở máy |

**1. Chạy web trên máy**
1. Cài **Node.js** bản 22 trở lên: https://nodejs.org (chọn bản LTS, bấm Next đến hết).
2. Tải code: trên GitHub bấm **Code → Download ZIP** rồi giải nén, hoặc nhờ AI chạy `git clone https://github.com/minhnguyet17/jadecard`.
3. Mở cửa sổ lệnh trong thư mục `jadecard`, gõ `npm install`, rồi gõ `npm start`.
4. Mở trình duyệt vào http://localhost:5500.

Chạy trên máy thì đăng ký tài khoản mới không cần Gmail: mã OTP hiện ngay trên trang.

**2. Đăng ký VNPay sandbox (môi trường thử, không mất tiền thật)**
1. Vào https://sandbox.vnpayment.vn/devreg/ và điền thông tin. Ô "Địa chỉ website" điền link GitHub của repo, hoặc link Render ở bước 3.
2. VNPay gửi email có **Mã website (vnp_TmnCode)** và **Chuỗi bí mật (vnp_HashSecret)**. Không đưa hai giá trị này lên GitHub, không dán vào báo cáo.
3. Trong thư mục `jadecard`, chép file `.env.example` thành file `.env`. Mở `.env` bằng Notepad và điền:
   ```
   VNPAY_TMN_CODE=<Mã website trong email>
   VNPAY_HASH_SECRET=<Chuỗi bí mật trong email>
   ```
   Dòng `VNPAY_RETURN_URL` giữ nguyên địa chỉ `localhost`. Lưu file rồi tắt và chạy lại `npm start`.

**3. Đưa web lên Render bằng tài khoản của bạn**
1. Vào https://render.com và đăng nhập bằng GitHub `minhnguyet17`.
2. Bấm **New + → Blueprint**, chọn repo `jadecard`. Render tự đọc file `render.yaml`.
3. Render hỏi các biến cần điền:
   - `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`: như bước 2.
   - `VNPAY_RETURN_URL`: `https://<tên-của-bạn>.onrender.com/api/payments/vnpay/return`.
   - `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`: để trống được. Gói miễn phí của Render chặn gửi email, nên trên bản online khách mới không đăng ký được; tài khoản mẫu vẫn đăng nhập bình thường.
4. Chờ build xong, mở link `https://<tên-của-bạn>.onrender.com`.
5. Đăng nhập trang quản lý merchant VNPay sandbox, đặt **IPN URL** = `https://<tên-của-bạn>.onrender.com/api/payments/vnpay/ipn`.
6. Nếu link khác `jadecard.onrender.com`, nhờ AI đổi link trong slide (trang 1, 14, 17) và trong README.

**4. Thử thanh toán**

Đăng nhập `kenjiro@example.com` / `jadecard123`, thêm sản phẩm vào giỏ, chọn **VNPay** rồi Đặt hàng. Trên trang VNPay chọn ngân hàng **NCB** và nhập thẻ test:

| Trường | Giá trị |
|---|---|
| Số thẻ | `9704198526191432198` |
| Tên chủ thẻ | `NGUYEN VAN A` |
| Ngày phát hành | `07/15` |
| Mật khẩu OTP | `123456` |

Kết quả mong đợi:
- Trang kết quả báo **Thanh toán thành công**.
- Trong trang Quản trị → Đơn hàng, đơn hiện "đã nhận tiền" và Admin xác nhận được.
- Làm lại một lần nhưng bấm **Hủy** trên trang VNPay: đơn vẫn chưa thanh toán và có nút "Thanh toán lại".

Chụp màn hình từng bước, ảnh phải **thấy ngày giờ** (đề yêu cầu).

**5. Điền slide** (`docs/thuyet-trinh/JadeCard-thuyet-trinh.pptx`)
- Trang 1: họ tên, MSSV, tên giảng viên.
- Trang 15, ô "Sinh viên": ghi **đúng** phần bạn tự làm (ví dụ: chạy và kiểm thử thật, cấu hình VNPay, viết báo cáo, thuyết trình…).
- Mỗi slide có sẵn **ghi chú lời nói** ở khung Notes bên dưới: đọc theo đó là đủ 12–15 phút.

**6. Viết báo cáo Word** (tên file và tên bài nộp: `NhomXYZ.docx`, ví dụ `Nhom01.docx`; sai tên −1 điểm, sai định dạng −2 điểm)

| Phần (theo §10 quy định) | Lấy nội dung từ |
|---|---|
| Bìa + **bảng phân công chi tiết** (thiếu hoặc sơ sài thì tối đa 6 điểm) | Ghi trung thực, khớp `AI_USAGE_LOG.md` (xem lưu ý cuối Phần A) |
| Mục lục nội dung, hình, bảng | Word tự tạo (References → Table of Contents) |
| Ch.1 Tổng quan: lý do, bối cảnh, mục tiêu, đối tượng, phạm vi, phương pháp | `README.md` mục 1–2, `REQUIREMENTS.md`, `PROJECT_PLAN.md`, `docs/customer-survey.md` |
| Ch.2 Phân tích: ≥3 website tương tự, kiến trúc, CSDL, 3 flow Product / Cart / Checkout, hạn chế | `docs/competitor-analysis.md`, `docs/business-workflow.md`, `docs/user-roles.md`, `server/schema.sql`, `README.md` mục 5–6 |
| Ch.3 Phát triển: mỗi chức năng gồm mô tả, thiết kế, CSDL, flow, code, giải thích, trước/sau, test, AI | `CHANGELOG.md`, `docs/huong-dan-vnpay.md` (Payment), `server/vouchers.js` (Voucher), `server/checkout.js` (Shipping) |
| Ch.4 Bảo mật và kiểm thử | `docs/test-report-tmdt.md` và các `docs/test-report-*.md` khác; slide 12 (bảo mật) |
| Ch.5 Kết luận: kết quả, hạn chế, hướng phát triển | Slide 16 |
| Tài liệu tham khảo + Phụ lục | Phụ lục **bắt buộc**: link GitHub, link website, CSDL, hướng dẫn chạy (bước 1 ở trên), tài khoản demo, ảnh chụp, test case, AI log, danh mục nguồn code / API |

Có thể nhờ AI soạn từng chương từ các file trên. Bạn đọc lại, sửa theo ý mình, và kiểm tra đạo văn dưới 20%.

**7. Chuẩn bị bảo vệ** (§12 quy định)
- **Demo bằng máy của bạn** (`npm start`, mở sẵn trình duyệt) chứ không dùng bản Render: bản Render "ngủ" sau 15 phút và mở lại mất khoảng 1 phút, mà mở chương trình quá 1 phút thì bị **−5 điểm cá nhân**.
- GV sẽ yêu cầu **sửa code tại chỗ**, gồm một việc đơn giản (thêm field, thêm bộ lọc, sửa validation…) và một việc nâng cao (đổi logic voucher, checkout, VNPay…). Ôn trước với AI bằng câu hỏi và bài tập ở `docs/huong-dan-vnpay.md` mục 10. Câu hỏi phải trả lời ngay, chậm thì bị trừ 0.5 điểm cho mỗi 20 giây.
- **Giữ link GitHub và website sống tới khi có điểm** (mất link −3 điểm).

### Tài khoản demo (mật khẩu chung `jadecard123`)

| Email | Vai trò |
|---|---|
| `admin@jadecard.test` | Quản trị (Dashboard, sản phẩm, đơn, voucher…) |
| `kenjiro@example.com` | Khách hàng (mua hàng, VNPay) |
| `son@example.com`, `pikafan@example.com` | Khách hàng khác |

### Lưu ý trung thực (đề §9: không được dùng AI để che giấu đóng góp thật)

`AI_USAGE_LOG.md` đã ghi những phần AI viết, trong đó lần 13 là phần lõi VNPay. Bảng phân công trong báo cáo và slide 15 phải khớp với file này: **không ghi là mình tự viết phần AI viết**, và không sửa hay lùi ngày commit. Nhớ điền các dòng *"Sinh viên điền"* ở lần 12 và 13.

---

## PHẦN B: Dành cho trợ lý AI

- **Người dùng không rành kỹ thuật.** Làm thay các lệnh, hướng dẫn từng bước bấm chuột, giải thích ngắn gọn. Thứ tự việc là Phần A, bước 1 → 7.
- **Trạng thái:** `npm test` cho 50/50 (43 API + 7 VNPay). Đọc `AGENTS.md` (quy tắc code: JS thuần, SCSS, Express 5, `node:sqlite`, CSRF qua `apiRequest()`, `escapeHtml()`) trước khi sửa. Sửa gì cũng chạy lại `npm test`. Giữ nguyên tên và tham số các hàm trong `server/vnpay.js` và `handleVnpayResult` (`server/payments.js`), vì route và test gọi trực tiếp.
- **Bí mật:** khóa VNPay chỉ nằm trong `.env` (đã có trong `.gitignore`) hoặc biến env trên Render. Không bao giờ commit, không dán vào báo cáo hay slide.
- **Render:** dùng Blueprint `render.yaml` (gói free: CSDL SQLite và ảnh tải lên mất khi restart, server tự nạp lại dữ liệu mẫu; SMTP bị chặn). Nếu link mới khác `jadecard.onrender.com`, sửa link ở slide 1, 14, 17 (file pptx), `README.md`, và Phần A của file này.
- **Slide:** file `.pptx` sửa trực tiếp được. Chỉ còn các chỗ `[...]` ở slide 1 và 15.
- **Báo cáo Word:** theo bảng ở Phần A bước 6 (cấu trúc §10 của file quy định đồ án). Chương 3 quan trọng nhất: mỗi chức năng có mô tả, requirement, design, CSDL, flow, code, giải thích, before/after, testing, AI. Dùng ảnh chụp thật có ngày giờ; không trình bày nội dung AI tạo như minh chứng khi chưa kiểm chứng.
- **Trung thực:** bảng phân công phải khớp `AI_USAGE_LOG.md`. Không ghi người dùng tự viết phần AI viết; không sửa hay lùi ngày commit; mỗi lần AI hỗ trợ mới thì thêm một mục vào `AI_USAGE_LOG.md`.
- **Ôn bảo vệ:** dùng `docs/huong-dan-vnpay.md` mục 10 và các bài tập sửa code trong đó. Cho người dùng tự sửa thử trên máy rồi chạy `npm test`.
