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
- **Bản nháp báo cáo Word** `NhomXYZ.docx` (khoảng 46 trang, đủ cấu trúc §10): được gửi kèm riêng, **không để trên GitHub** (repo công khai, để bản nháp ở đó dễ bị máy kiểm tra đạo văn tính trùng).
- **Website online:** https://jadecard.onrender.com. Tài khoản **Render** và **VNPay sandbox** đều đã đăng ký bằng **email của bạn**: đăng nhập bằng email đó (hoặc "Quên mật khẩu" để đặt lại).

### Việc còn lại (làm theo thứ tự)

| # | Việc | Thời gian | Kết quả cần có |
|---|---|---|---|
| 1 | Chạy web trên máy | 15 phút | Mở được http://localhost:5500 |
| 2 | Lấy khóa VNPay từ email, điền vào máy | 10 phút | Thanh toán chạy trên máy |
| 3 | Kiểm tra cấu hình Render và VNPay | 10 phút | Thanh toán chạy trên bản online |
| 4 | Thử thanh toán và chụp màn hình | 20 phút | Ảnh có ngày giờ cho báo cáo |
| 5 | Điền slide | 10 phút | Không còn chỗ `[...]` |
| 6 | Hoàn thiện báo cáo Word (đã có bản nháp) | 3–4 giờ | File `NhomXYZ.docx` hoàn chỉnh |
| 7 | Chuẩn bị bảo vệ | 1 buổi | Demo trơn tru dưới 1 phút mở máy |

**1. Chạy web trên máy**
1. Cài **Node.js** bản 22 trở lên: https://nodejs.org (chọn bản LTS, bấm Next đến hết).
2. Tải code: trên GitHub bấm **Code → Download ZIP** rồi giải nén, hoặc nhờ AI chạy `git clone https://github.com/minhnguyet17/jadecard`.
3. Mở cửa sổ lệnh trong thư mục `jadecard`, gõ `npm install`, rồi gõ `npm start`.
4. Mở trình duyệt vào http://localhost:5500.

Chạy trên máy thì đăng ký tài khoản mới không cần Gmail: mã OTP hiện ngay trên trang.

**2. Lấy khóa VNPay, điền vào máy**
1. Tìm trong hộp thư của bạn email từ **VNPay sandbox** (sandbox.vnpayment.vn). Email có **Mã website (vnp_TmnCode)** và **Chuỗi bí mật (vnp_HashSecret)**. Không đưa hai giá trị này lên GitHub, không dán vào báo cáo.
2. Trong thư mục `jadecard`, chép file `.env.example` thành file `.env`. Mở `.env` bằng Notepad và điền:
   ```
   VNPAY_TMN_CODE=<Mã website trong email>
   VNPAY_HASH_SECRET=<Chuỗi bí mật trong email>
   ```
   Dòng `VNPAY_RETURN_URL` giữ nguyên địa chỉ `localhost`. Lưu file rồi tắt và chạy lại `npm start`.

**3. Kiểm tra cấu hình Render và VNPay** (web đã deploy sẵn, chỉ cần kiểm tra)
1. Đăng nhập https://render.com bằng email của bạn, mở service **jadecard** → **Environment**.
2. Bấm biểu tượng con mắt để xem giá trị và đối chiếu:
   - `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`: khớp với email VNPay, không thừa dấu cách.
   - `VNPAY_RETURN_URL` = `https://jadecard.onrender.com/api/payments/vnpay/return`.

   Nếu sửa gì thì bấm **Save**, Render tự deploy lại sau vài phút.
3. Đăng nhập trang quản lý merchant VNPay sandbox bằng email của bạn, kiểm tra **IPN URL** = `https://jadecard.onrender.com/api/payments/vnpay/ipn`.
4. Không cần điền `SMTP_*`: gói miễn phí của Render chặn gửi email, nên trên bản online khách mới không đăng ký được. Tài khoản mẫu vẫn đăng nhập bình thường; muốn demo đăng ký thì làm trên máy.
5. Thanh toán trên Render **mới đi hết luồng thật**: VNPay gọi được IPN về server. Trên máy, kết quả được ghi nhận qua Return URL.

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

**6. Hoàn thiện báo cáo Word** (tên file và tên bài nộp: `NhomXYZ.docx`, ví dụ `Nhom01.docx`; sai tên −1 điểm, sai định dạng −2 điểm)

Bản nháp đã có đủ nội dung theo bảng dưới. Việc còn lại:
- Đổi tên file theo tên nhóm.
- Điền mọi chỗ `[...]`: bìa, bảng đánh giá mức độ tham gia (cột "Sinh viên"), kết quả thử VNPay, link Drive, cột "Sinh viên kiểm tra" ở Phụ lục G.
- Thay các dòng tô vàng `[CHÈN HÌNH: …]` bằng ảnh chụp có ngày giờ.
- Xóa các đoạn "Ghi chú cho người hoàn thiện…", nhấn chuột phải vào Mục lục → Update Field.
- Format theo chuẩn của trường và kiểm tra đạo văn dưới 20%.

Bảng nguồn nội dung (để đối chiếu khi sửa):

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

- **Việc đầu tiên:** mở `THONG-TIN-NOP-BAI.example.md`, hỏi người dùng các thông tin trong đó, lưu vào `THONG-TIN-NOP-BAI.md` (không commit) rồi tự điền vào báo cáo, slide và `AI_USAGE_LOG.md`. Mục "phần tự làm" chỉ ghi đúng điều người dùng kể, không tự viết thay.
- **Việc cuối cùng:** làm theo mục 3 của file đó, gồm việc xóa file này, file mẫu và dòng 📌 trong README. Giữ nguyên `AI_USAGE_LOG.md`, `CHANGELOG.md` và lịch sử commit.

- **Người dùng không rành kỹ thuật.** Làm thay các lệnh, hướng dẫn từng bước bấm chuột, giải thích ngắn gọn. Thứ tự việc là Phần A, bước 1 → 7.
- **Trạng thái:** `npm test` cho 50/50 (43 API + 7 VNPay). Đọc `AGENTS.md` (quy tắc code: JS thuần, SCSS, Express 5, `node:sqlite`, CSRF qua `apiRequest()`, `escapeHtml()`) trước khi sửa. Sửa gì cũng chạy lại `npm test`. Giữ nguyên tên và tham số các hàm trong `server/vnpay.js` và `handleVnpayResult` (`server/payments.js`), vì route và test gọi trực tiếp.
- **Bí mật:** khóa VNPay chỉ nằm trong `.env` (đã có trong `.gitignore`) hoặc biến env trên Render. Không bao giờ commit, không dán vào báo cáo hay slide.
- **Render và VNPay:** cả hai đã đăng ký bằng email của người dùng. Service `jadecard` đã deploy bằng Blueprint `render.yaml`, link https://jadecard.onrender.com, tự deploy lại mỗi khi push lên `main`. Gói free: CSDL SQLite và ảnh tải lên mất khi restart, server tự nạp lại dữ liệu mẫu; SMTP bị chặn. Chỉ cần kiểm tra biến env và IPN URL (Phần A, bước 3).
- **Slide:** file `.pptx` sửa trực tiếp được. Chỉ còn các chỗ `[...]` ở slide 1 và 15.
- **Sự thật về chức năng:** trang Check thẻ (`check-card.html`) mới là giao diện, **chưa có OCR**; tra giá thật làm qua tìm thẻ trên TCGdex (`js/card-service.js`, dùng ở Bộ sưu tập và Đăng tin ký gửi). "Thu mua" (bán đứt cho shop) **chưa làm**, được thay bằng Ký gửi tại cửa hàng. Báo cáo và slide đã ghi đúng như vậy; đừng viết khác.
- **Báo cáo Word:** người dùng có bản nháp `NhomXYZ.docx` (không có trong repo). Bản nháp đã theo đúng cấu trúc §10 của file quy định đồ án; việc của bạn là hoàn thiện như Phần A bước 6 và format. Chương 3 quan trọng nhất: mỗi chức năng có mô tả, requirement, design, CSDL, flow, code, giải thích, before/after, testing, AI. Dùng ảnh chụp thật có ngày giờ; không trình bày nội dung AI tạo như minh chứng khi chưa kiểm chứng.
- **Trung thực:** bảng phân công phải khớp `AI_USAGE_LOG.md`. Không ghi người dùng tự viết phần AI viết; không sửa hay lùi ngày commit; mỗi lần AI hỗ trợ mới thì thêm một mục vào `AI_USAGE_LOG.md`.
- **Ôn bảo vệ:** dùng `docs/huong-dan-vnpay.md` mục 10 và các bài tập sửa code trong đó. Cho người dùng tự sửa thử trên máy rồi chạy `npm test`.
