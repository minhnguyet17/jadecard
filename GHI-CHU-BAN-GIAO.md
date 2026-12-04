# Ghi chú bàn giao cho agent (04/12/2026)

Người tiếp nhận **không rành kỹ thuật**: hướng dẫn từng bước bấm chuột, nói rõ ô nào điền gì, không bắt đọc code.

- **Trạng thái:** code đã xong, `npm test` cho 50/50 đạt. Trước khi sửa, đọc `AGENTS.md` (quy tắc code) và `docs/huong-dan-vnpay.md` (luồng VNPay). Sửa gì cũng phải chạy lại `npm test`. Giữ nguyên tên và tham số các hàm trong `server/vnpay.js` và `handleVnpayResult` (`server/payments.js`), vì route và test gọi trực tiếp các hàm này. Kiểm tra thay đổi ngày 04/12 đã lên GitHub chưa (`git log`). Nếu chưa thì commit rồi push.
- **Cần điền trên Render** (render.com → service `jadecard` → Environment). `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET` lấy từ email VNPay sandbox, dán vào không được thừa dấu cách. `VNPAY_RETURN_URL` = `https://jadecard.onrender.com/api/payments/vnpay/return`. Bấm Save thì Render tự deploy lại.
- **Cần điền trên máy:** chép `.env.example` thành `.env`, điền 2 khóa VNPay như trên, giữ `VNPAY_RETURN_URL` là địa chỉ `localhost`. Rồi chạy `npm install` và `npm start`.
- **Trong trang quản lý merchant VNPay sandbox:** IPN URL = `https://jadecard.onrender.com/api/payments/vnpay/ipn`.
- **Bước duy nhất chưa kiểm chứng:** thanh toán thật bằng thẻ test NCB (`docs/huong-dan-vnpay.md`, mục 8), vì bộ test dùng khóa giả. Thử cả trường hợp trả tiền thành công lẫn bấm Hủy, và chụp màn hình có ngày giờ để đưa vào báo cáo.
- **Giới hạn đã biết:** gói free của Render chặn SMTP. Vì vậy trên bản online khách mới không đăng ký được (tài khoản mẫu vẫn đăng nhập được), nên demo đăng ký trên máy. Dữ liệu online cũng mất mỗi lần server khởi động lại.
- **Việc còn lại của người tiếp nhận:**
  - Viết báo cáo Word `NhomXYZ.docx` theo §10 của file quy định đồ án.
  - Điền các chỗ `[...]` trong `docs/thuyet-trinh/JadeCard-thuyet-trinh.pptx`: họ tên, MSSV, giảng viên, và ô "Sinh viên" ở slide 15.
  - Điền các mục "Sinh viên điền" ở lần 12 và 13 trong `AI_USAGE_LOG.md`.
  - Ôn câu hỏi bảo vệ ở `docs/huong-dan-vnpay.md`, mục 10. Lúc bảo vệ GV sẽ bắt sửa code tại chỗ.
- **Trung thực (bắt buộc theo §9):** `AI_USAGE_LOG.md` lần 13 ghi phần lõi VNPay do AI viết. Bảng phân công trong báo cáo và slide 15 phải khớp với ghi nhận này: không ghi người dùng tự viết phần AI viết, không sửa hay lùi ngày commit.
