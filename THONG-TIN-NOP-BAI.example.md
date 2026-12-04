# Thông tin nộp bài (mẫu)

> **Dành cho trợ lý AI.** Hỏi người dùng từng mục bên dưới (một lần, gom thành một danh sách câu hỏi).
> Lưu câu trả lời vào file `THONG-TIN-NOP-BAI.md` (đã có trong `.gitignore`, **không commit**: repo công khai),
> rồi tự điền vào các chỗ ghi ở cột "Điền vào". Mục nào người dùng chưa trả lời thì giữ nguyên `[...]`.

## 1. Thông tin cá nhân và lớp

| Khóa | Hỏi người dùng | Điền vào |
|---|---|---|
| `HO_TEN` | Họ và tên đầy đủ | Bìa báo cáo; slide 1 (`[Họ tên – MSSV]`) |
| `MSSV` | Mã số sinh viên | Bìa báo cáo; slide 1 |
| `TEN_NHOM` | Tên nhóm theo LMS, ví dụ `Nhom01` | Bìa báo cáo (`[Tên nhóm, ví dụ Nhóm01]`); **tên file** `NhomXYZ.docx` → `<TEN_NHOM>.docx` |
| `GIANG_VIEN` | Họ tên giảng viên (file quy định đồ án ghi: TS. Nguyễn Mạnh Tuấn; xác nhận lại) | Bìa báo cáo (`[Họ tên giảng viên]`); slide 1 (`[Tên giảng viên]`) |
| `MA_LOP` | Mã lớp học phần | Bìa báo cáo (`[Mã lớp]`) |
| `THANG_NOP` | Tháng nộp bài | Bìa báo cáo (`tháng [..] năm 2026`) |
| `LINK_DRIVE` | Link Google Drive chứa mã nguồn, ảnh, hướng dẫn (phải mở được tới khi có điểm) | Báo cáo, Phụ lục A (`[điền link…]`) |

## 2. Phần tự làm (bắt buộc trung thực, theo §9 của quy định)

**Không tự suy ra hay viết thay** các mục này. Chỉ ghi đúng điều người dùng kể lại; nếu người dùng
không làm hạng mục nào thì ghi "Không", đừng để trống hay bịa.

| Khóa | Hỏi người dùng | Điền vào |
|---|---|---|
| `PHAN_TU_LAM` | Với từng hạng mục trong Bảng 0.1 của báo cáo (khảo sát, thiết kế, giao diện, JavaScript, backend, chức năng TMĐT, VNPay, kiểm thử, triển khai, báo cáo, thuyết trình): bạn đã tự làm hoặc tự kiểm tra gì? | Báo cáo, Bảng 0.1, cột "Sinh viên"; slide 15, ô "Sinh viên" (tóm tắt 2–3 dòng) |
| `KIEM_TRA_AI` | Với mỗi lần dùng AI (Phụ lục G, lần 1–14): bạn đã kiểm tra, sửa hay giữ gì? | Báo cáo, Bảng G.1, cột "Sinh viên kiểm tra"; các dòng *"Sinh viên điền"* trong `AI_USAGE_LOG.md` (lần 12–14) |
| `KET_QUA_VNPAY` | Đã thử thanh toán bằng thẻ test NCB chưa? Kết quả (thành công / hủy), ngày giờ thử | Báo cáo, mục 3.7 (Testing) và mục 4.3 (`[điền]`) |

## 3. Sau khi điền xong

1. Báo cáo: xóa các đoạn "Ghi chú cho người hoàn thiện…", chèn ảnh vào các dòng `[CHÈN HÌNH: …]`, nhấn chuột phải vào Mục lục → Update Field.
2. Kiểm tra không còn chỗ `[...]` trong báo cáo, slide và `AI_USAGE_LOG.md`.
3. Commit phần đã sửa trong repo (`AI_USAGE_LOG.md`, slide). **Không commit** `THONG-TIN-NOP-BAI.md` và file báo cáo Word.
4. Dọn tài liệu bàn giao: xóa `GHI-CHU-BAN-GIAO.md` và file mẫu này (`THONG-TIN-NOP-BAI.example.md`), xóa dòng 📌 đầu `README.md`, commit với nội dung "Dọn tài liệu hướng dẫn". **Giữ nguyên** `AI_USAGE_LOG.md`, `CHANGELOG.md` và lịch sử commit, vì đó là minh chứng bắt buộc của đồ án.
