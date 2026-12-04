# Hướng dẫn làm module thanh toán VNPay (sandbox)

> **Trạng thái (04/12/2026): đã cài đặt xong, `npm test` = 50/50 đạt.** Code do AI viết (xem
> AI_USAGE_LOG.md lần 13). Tài liệu này giữ nguyên dạng "từng bước" để **đọc hiểu và chuẩn bị bảo vệ**:
> mỗi bước khớp với một hàm đã có trong `server/vnpay.js` / `server/payments.js`. Những chỗ nói "xóa `todo`"
> đã làm xong. Việc còn lại: điền khóa VNPay (mục 2) và thử thật bằng thẻ test (mục 8).

> Giải thích module thanh toán VNPay của JadeCard, theo đúng thứ tự các hàm trong code:
> **phần lõi** gồm ký dữ liệu, tạo URL thanh toán, kiểm tra chữ ký, xử lý kết quả VNPay trả về.
> Đây đúng là những gì đề bài yêu cầu sinh viên phải hiểu: *payment request, payment response,
> return URL/callback, payment status, xác thực kết quả thanh toán*.

---

## 0. Tổng quan: bạn viết gì, cái gì đã có

| File | Ai làm | Nội dung |
|---|---|---|
| `server/vnpay.js` | Đã viết (AI) | 4 hàm: `signData`, `sign`, `buildPaymentUrl`, `verifySignature` |
| `server/payments.js` | Đã viết (AI) (hàm `handleVnpayResult`) | Xử lý kết quả VNPay: kiểm tra chữ ký, số tiền, cập nhật trạng thái |
| `server/payments.js` (`createVnpayPayment`) | Có sẵn | Kiểm tra đơn hợp lệ, tạo dòng giao dịch, gọi `buildPaymentUrl` của bạn |
| `server/routes/payments.js` | Có sẵn | API `/api/payments/vnpay/create`, `/return`, `/ipn` |
| `server/schema.sql` | Có sẵn | Bảng `payment_transactions`, cột `payment = 'vnpay'`, `paid_at` |
| `cart.html`, `orders.html`, `payment-result.html` | Có sẵn | Chọn VNPay, nút "Thanh toán lại", trang kết quả |
| `tests/payment.test.js` | Có sẵn | 7 bài test PAY-01 → PAY-07 kiểm tra phần bạn viết |

Hiện tại `npm test` báo `pass 50`: cả 7 bài test thanh toán đã đạt.

**Ước lượng:** khoảng 60–90 dòng code, 3–5 giờ cả đọc hiểu và thử.

---

## 1. Hiểu luồng thanh toán trước khi code

```mermaid
sequenceDiagram
    participant K as Khách (trình duyệt)
    participant S as Server JadeCard
    participant V as VNPay
    K->>S: POST /api/orders (payment = vnpay)
    S-->>K: Đơn DH-00012 (chưa thanh toán)
    K->>S: POST /api/payments/vnpay/create
    Note over S: createVnpayPayment() tạo giao dịch<br/>buildPaymentUrl() ký dữ liệu (server/vnpay.js)
    S-->>K: payUrl (https://sandbox.vnpayment.vn/...&vnp_SecureHash=...)
    K->>V: Chuyển sang trang VNPay, nhập thẻ test
    V-->>K: Chuyển về Return URL kèm vnp_* (kết quả)
    K->>S: GET /api/payments/vnpay/return?vnp_...
    V->>S: GET /api/payments/vnpay/ipn?vnp_... (máy chủ gọi máy chủ)
    Note over S: handleVnpayResult() (server/vnpay.js)<br/>kiểm tra chữ ký → số tiền → ghi nhận 1 lần
    S-->>V: { RspCode: "00", Message: "Confirm Success" }
    S-->>K: Chuyển tới payment-result.html
```

Năm khái niệm đề bài hỏi, trả lời bằng chính dự án:

| Khái niệm | Trong JadeCard |
|---|---|
| **Payment request** | URL `buildPaymentUrl()` tạo ra: các tham số `vnp_*` (số tiền, mã giao dịch, Return URL...) + chữ ký `vnp_SecureHash` |
| **Payment response** | Bộ tham số `vnp_*` VNPay gửi về: `vnp_ResponseCode`, `vnp_TransactionStatus`, `vnp_TransactionNo`, `vnp_Amount`... |
| **Return URL / callback** | Return URL: trình duyệt khách được đưa về `/api/payments/vnpay/return`. IPN: **máy chủ VNPay** gọi thẳng `/api/payments/vnpay/ipn` (đáng tin hơn vì không qua trình duyệt khách) |
| **Payment status** | `payment_transactions.status`: `pending → success / failed`; `orders.payment_status`: `unpaid → paid` |
| **Xác thực kết quả** | Tính lại HMAC-SHA512 trên dữ liệu nhận được bằng khóa bí mật, so với `vnp_SecureHash`. Sai → bỏ qua. Sau đó còn so số tiền và chỉ xử lý mỗi giao dịch **một lần** |

**Vì sao phải ký?** Return URL đi qua trình duyệt của khách. Nếu không có chữ ký, khách chỉ cần sửa
`vnp_ResponseCode=00` trên thanh địa chỉ là "thanh toán thành công" mà không trả đồng nào. Chữ ký dùng
khóa bí mật mà chỉ VNPay và server biết, nên sửa bất kỳ ký tự nào là chữ ký sai.

---

## 2. Chuẩn bị

1. **Đăng ký tài khoản sandbox:** https://sandbox.vnpayment.vn/devreg/
   - Ô "Địa chỉ website": điền link web đã deploy (xem mục 9, Render cho link miễn phí dạng
     `https://jadecard.onrender.com`). Chưa deploy thì thử điền link GitHub của repo.
   - VNPay gửi email gồm **vnp_TmnCode** (mã website) và **vnp_HashSecret** (chuỗi bí mật).
     **Không** đưa 2 giá trị này lên GitHub, không dán vào báo cáo.
2. Mở file `.env` (máy của bạn), điền:
   ```
   VNPAY_TMN_CODE=<mã trong email>
   VNPAY_HASH_SECRET=<chuỗi bí mật trong email>
   VNPAY_RETURN_URL=http://localhost:5500/api/payments/vnpay/return
   ```
3. Chạy `npm test`: kết quả phải là `pass 50`, `fail 0`.
4. Chạy riêng bộ test thanh toán khi làm: `node --test tests/payment.test.js`

---

## 3. Bước 1: `signData(params)` (chuỗi dữ liệu để ký)

**Quy tắc** (theo tài liệu VNPay, API 2.1.0):

1. Lấy tất cả tên tham số, **bỏ** `vnp_SecureHash` và `vnp_SecureHashType`.
2. Sắp xếp tên theo thứ tự tăng dần (bảng chữ cái).
3. Mỗi tham số viết thành `tên=giá trị`, trong đó **giá trị được mã hóa URL** và dấu cách thành `+`.
4. Nối các cặp bằng `&`.

**Gợi ý API JavaScript:** `Object.keys()`, `.filter()`, `.sort()`, `.map()`, `.join("&")`,
`encodeURIComponent()` (nó biến dấu cách thành `%20`, nên cần thay `%20` bằng `+`).

**Tự kiểm tra:** với bộ `SAMPLE` trong `tests/payment.test.js`, kết quả phải đúng bằng `SAMPLE_DATA`:
```
vnp_Amount=32400000&vnp_Command=pay&vnp_CreateDate=20261202153045&...&vnp_OrderInfo=Thanh+toan+don+hang+DH-00012&...
```
Để ý: `vnp_ReturnUrl` sau khi mã hóa thành `http%3A%2F%2Flocalhost%3A5500%2F...`.

→ Xóa `{ todo: TODO }` ở **PAY-01**, chạy test.

---

## 4. Bước 2: `sign(params)` (chữ ký HMAC-SHA512)

Chữ ký = HMAC-SHA512 của chuỗi `signData(params)`, khóa là `VNPAY.hashSecret`, kết quả dạng **hex**.

**Gợi ý API Node.js** (`crypto` đã được `require` sẵn ở đầu file):
`crypto.createHmac(thuật_toán, khóa).update(dữ_liệu).digest(định_dạng)`.
Đưa dữ liệu vào dạng `Buffer.from(chuỗi, "utf-8")`.

**Tự kiểm tra:** `sign(SAMPLE)` phải bằng `SAMPLE_HASH` (bài test PAY-02 đặt khóa bí mật thử
`TESTSECRETJADECARD0123456789ABCD`).

→ Xóa `todo` ở **PAY-02**.

---

## 5. Bước 3: `buildPaymentUrl({ txnRef, amount, orderInfo, ipAddr, now })`

Tạo đối tượng `params` với **đúng 13 tham số** sau (thiếu hay thừa đều làm chữ ký khác với bài test):

| Tham số | Giá trị | Ghi chú |
|---|---|---|
| `vnp_Version` | `VNPAY.version` (`"2.1.0"`) | |
| `vnp_Command` | `"pay"` | |
| `vnp_TmnCode` | `VNPAY.tmnCode` | mã website VNPay cấp |
| `vnp_Amount` | `String(amount * 100)` | **VNPay tính theo đơn vị nhỏ nhất: số tiền × 100** |
| `vnp_CurrCode` | `"VND"` | |
| `vnp_TxnRef` | `txnRef` | mã giao dịch, duy nhất (server tạo sẵn: `JC12T...`) |
| `vnp_OrderInfo` | `orderInfo` | nên không dấu: `Thanh toan don hang DH-00012` |
| `vnp_OrderType` | `"other"` | |
| `vnp_Locale` | `"vn"` | |
| `vnp_ReturnUrl` | `VNPAY.returnUrl` | |
| `vnp_IpAddr` | `ipAddr` | |
| `vnp_CreateDate` | `formatVnDate(now)` | hàm có sẵn, giờ Việt Nam `yyyyMMddHHmmss` |
| `vnp_ExpireDate` | `formatVnDate(now + 15 phút)` | `VNPAY.expireMinutes`; tạo `new Date(now.getTime() + ...)` |

URL kết quả: `VNPAY.payUrl + "?" + signData(params) + "&vnp_SecureHash=" + sign(params)`

→ Xóa `todo` ở **PAY-03**.

---

## 6. Bước 4: `verifySignature(query)`

`query` là `req.query` VNPay gửi về (đã có `vnp_SecureHash`).

1. Lấy chữ ký VNPay gửi: `query.vnp_SecureHash` (đổi về chữ thường cho chắc; thiếu thì coi là chuỗi rỗng).
2. Tự tính chữ ký: `sign(query)` (vì `signData` đã bỏ qua `vnp_SecureHash`, truyền nguyên `query` vào được).
3. So sánh: **độ dài phải bằng nhau** rồi dùng `crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))`.
   `timingSafeEqual` báo lỗi nếu 2 buffer khác độ dài, nên kiểm tra độ dài trước.

**Vì sao không dùng `===`?** So sánh thường dừng ở ký tự sai đầu tiên. Kẻ tấn công đo thời gian phản
hồi có thể đoán dần từng ký tự (timing attack). `timingSafeEqual` luôn mất cùng thời gian.

→ Xóa `todo` ở **PAY-04**. Bốn test đầu đạt là phần `vnpay.js` đã đúng.

---

## 7. Bước 5: `handleVnpayResult(query)` trong `server/payments.js`

Hàm dùng chung cho Return URL và IPN, trả về một đối tượng trong `IPN` (đã khai báo sẵn), thêm
`orderId` và `success` khi biết. Làm **theo đúng thứ tự** dưới đây:

| # | Kiểm tra | Kết quả trả về |
|---|---|---|
| 1 | `vnpay.verifySignature(query)` sai | `{ ...IPN.invalidSignature }` (97) |
| 2 | Không có dòng `payment_transactions` với `txn_ref = query.vnp_TxnRef` | `{ ...IPN.notFound }` (01) |
| 3 | `Number(query.vnp_Amount) / 100` khác `amount` đã lưu | `{ ...IPN.invalidAmount, orderId }` (04) |
| 4 | Giao dịch đã xử lý (`status` khác `'pending'`) | `{ ...IPN.alreadyConfirmed, orderId, success }` (02), **không cập nhật gì** |
| 5 | Thành công khi `vnp_ResponseCode === "00"` **và** `vnp_TransactionStatus === "00"` | cập nhật (xem dưới) rồi `{ ...IPN.ok, orderId, success }` |

**Cập nhật ở bước 5**, bọc trong `transaction(() => { ... })` để không ghi nửa vời:
- `payment_transactions`: `status` = `'success'` hoặc `'failed'`; lưu `response_code`, `transaction_no`
  (`vnp_TransactionNo`), `bank_code`, `pay_date`, `updated_at = nowIso()`.
- Nếu thành công: `orders` → `payment_status = 'paid'`, `paid_at = nowIso()`, `updated_at = nowIso()`.
- Thất bại (khách hủy mã `24`, hết hạn...): **không** đổi đơn. Đơn vẫn `unpaid`, khách bấm "Thanh toán lại".

**Gợi ý SQL:** `db.prepare("SELECT * FROM payment_transactions WHERE txn_ref = ?").get(...)`,
`db.prepare("UPDATE ... SET ... WHERE id = ?").run(...)`. Luôn dùng dấu `?` (chống SQL injection),
không ghép chuỗi.

**Vì sao bước 4 quan trọng (idempotent)?** VNPay có thể gọi IPN nhiều lần, và Return URL với IPN đều
gọi hàm này. Không chặn thì một giao dịch bị ghi nhận 2 lần.

→ Xóa `todo` ở **PAY-05, PAY-06, PAY-07**. Chạy `npm test`: mục tiêu là **50 pass, 0 todo**.

---

## 8. Thử thật với VNPay sandbox

1. `npm start`, đăng nhập (vd `kenjiro@example.com` / `jadecard123`), thêm sản phẩm vào giỏ.
2. Chọn **VNPay** → Đặt hàng → trình duyệt chuyển sang trang VNPay.
3. Chọn ngân hàng **NCB**, nhập thẻ test (theo trang tài liệu VNPay, nếu khác thì xem mục "Thẻ test"
   trên trang sandbox):

   | Trường | Giá trị |
   |---|---|
   | Số thẻ | `9704198526191432198` |
   | Tên chủ thẻ | `NGUYEN VAN A` |
   | Ngày phát hành | `07/15` |
   | Mật khẩu OTP | `123456` |

4. Trả tiền xong → về `payment-result.html` báo **Thanh toán thành công**. Vào Quản trị → Đơn hàng: đơn
   có "đã nhận lúc ..." và **giờ mới xác nhận được** (đơn VNPay chưa trả tiền thì Admin không xác nhận được).
5. Thử thêm: bấm **Hủy** trên trang VNPay → về trang kết quả báo "Bạn đã hủy giao dịch", đơn vẫn chưa
   thanh toán, có nút "Thanh toán lại".

**Chụp màn hình** từng bước (có ngày giờ) cho báo cáo Chương 3 và phụ lục: trang VNPay, trang kết quả,
đơn hàng trong Admin, bảng `payment_transactions`.

Mã `vnp_ResponseCode` hay gặp: `00` thành công · `24` khách hủy · `11` hết thời gian chờ ·
`51` không đủ số dư · `13` sai OTP · `79` sai mật khẩu quá số lần · `99` lỗi khác.

### IPN khi chạy trên máy

Máy chủ VNPay **không gọi được** `localhost`, nên chạy trên máy thì kết quả được ghi nhận qua Return URL
(cùng hàm `handleVnpayResult`, cùng kiểm tra chữ ký nên vẫn an toàn). Muốn thử IPN thật:
- Có link công khai: deploy (mục 9), hoặc tạm dùng Cloudflare Tunnel / ngrok trỏ vào `localhost:5500`.
- Đăng nhập trang quản lý merchant sandbox, cấu hình **IPN URL** = `https://<link>/api/payments/vnpay/ipn`.

---

## 9. Deploy để có link website (Render, miễn phí)

Repo đã có sẵn `render.yaml`.

1. Đẩy code lên GitHub (tài khoản của bạn).
2. Vào https://render.com → đăng nhập bằng GitHub → **New + → Blueprint** → chọn repo `jadecard`.
3. Render hỏi các biến `sync: false`: điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`,
   `VNPAY_RETURN_URL = https://<tên>.onrender.com/api/payments/vnpay/return`; Gmail (`SMTP_USER`,
   `SMTP_PASS`, `MAIL_FROM`) nếu muốn khách mới đăng ký được. `SESSION_SECRET` Render tự tạo.
4. Chờ build xong → mở `https://<tên>.onrender.com`.

**Lưu ý gói miễn phí:** ổ đĩa không lưu bền. CSDL và ảnh tải lên bị xóa khi server khởi động lại
(sau 15 phút không ai truy cập thì server ngủ). Server tự nạp lại dữ liệu mẫu nên link vẫn luôn chạy,
nhưng dữ liệu bạn tạo thêm sẽ mất. Lần mở đầu sau khi ngủ mất khoảng 1 phút. Vì vậy **lúc bảo vệ hãy
demo bằng `npm start` trên máy** (đề trừ điểm nếu mở chương trình quá 1 phút). Muốn giữ dữ liệu: nâng gói
có Persistent Disk (xem chú thích trong `render.yaml`) hoặc thuê VPS.

---

## 10. Câu hỏi bảo vệ hay gặp (tự trả lời được sau khi làm)

1. *Vì sao `vnp_Amount` nhân 100?* VNPay quy định số tiền theo đơn vị nhỏ nhất, không có phần thập phân.
2. *Khách sửa `vnp_ResponseCode=00` trên URL thì sao?* Chữ ký không khớp → `97`, không ghi nhận.
3. *Khách sửa `vnp_Amount` cho nhỏ lại?* Chữ ký sai; kể cả chữ ký đúng (giao dịch thật với số tiền
   khác) thì bước so số tiền trả `04`.
4. *Return URL và IPN khác nhau thế nào, cái nào đáng tin hơn?* IPN, vì máy chủ gọi máy chủ: khách tắt
   trình duyệt giữa chừng thì Return URL không về, nhưng IPN vẫn đến.
5. *VNPay gọi IPN 2 lần thì sao?* Lần 2 thấy giao dịch không còn `pending` → `02`, không cộng lần nữa.
6. *Khóa bí mật để ở đâu?* File `.env` (đã nằm trong `.gitignore`) / biến môi trường trên Render;
   không đưa lên GitHub, không gửi xuống trình duyệt.
7. *Vì sao đơn VNPay chưa trả tiền thì Admin không xác nhận được?* Tránh giữ hàng / giao hàng cho đơn
   chưa có tiền (`server/orders.js` → `confirmOrder`).
8. *Muốn đổi thời hạn thanh toán thành 30 phút?* Sửa `VNPAY.expireMinutes` trong `server/vnpay.js`.

**Bài tập sửa code GV có thể yêu cầu:**
- Không cho thanh toán VNPay đơn dưới 10.000 ₫ → thêm điều kiện trong `createVnpayPayment`.
- Hiện tên ngân hàng (`bank_code`) trên trang Admin đơn hàng → thêm vào `orderView` + `admin-orders-page.js`.
- Tự hủy đơn VNPay quá 30 phút chưa trả tiền → thêm kiểm tra giống `runExpiry` của ký gửi.

---

## 11. Ghi nhận đóng góp (trung thực)

- Phần lõi `server/vnpay.js` và `handleVnpayResult` do **AI viết** (AI_USAGE_LOG.md lần 13). Trong bảng
  phân công của báo cáo, ghi đúng như vậy; phần của sinh viên là đọc hiểu, cấu hình VNPay, kiểm thử thật
  và những chỗ tự sửa thêm (nếu có).
- Sửa gì thêm thì commit bằng tài khoản GitHub của mình, ghi rõ nội dung sửa.

## Checklist hoàn thành

- [ ] Có `vnp_TmnCode`, `vnp_HashSecret` trong `.env` (không commit)
- [x] PAY-01 → PAY-07 đạt; `npm test` = 50 pass (04/12/2026)
- [ ] Thanh toán thành công bằng thẻ NCB test; thử cả trường hợp hủy
- [ ] Ảnh chụp các bước có ngày giờ
- [ ] (Nếu có link công khai) cấu hình IPN URL và thử IPN
- [ ] Commit theo từng bước bằng tài khoản của bạn
