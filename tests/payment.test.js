// ======================================================================
// KIỂM THỬ MODULE THANH TOÁN VNPAY (server/vnpay.js, server/payments.js)
// Chạy: npm test   (hoặc riêng file này: node --test tests/payment.test.js)
//
// Các test đang đánh dấu { todo } vì phần lõi VNPay do sinh viên viết (docs/huong-dan-vnpay.md).
// Test "todo" vẫn chạy và in kết quả, nhưng chưa đạt thì KHÔNG làm cả bộ test thất bại.
// Viết xong bước nào thì xóa chữ "todo" của test bước đó để nó thành test bắt buộc.
// ======================================================================
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "jadecard-pay-"));
process.env.NODE_ENV = "test";
process.env.DB_FILE = path.join(tempDir, "test.db");
process.env.UPLOAD_DIR = path.join(tempDir, "uploads");
// Khóa giả cho bài test (không phải khóa thật của cửa hàng)
process.env.VNPAY_TMN_CODE = "JADETEST";
process.env.VNPAY_HASH_SECRET = "TESTSECRETJADECARD0123456789ABCD";

const { seedDatabase, DEMO_PASSWORD } = require("../server/seed");
const { createApp } = require("../server/app");
const { db } = require("../server/db");
const vnpay = require("../server/vnpay");

seedDatabase();

const TODO = "Sinh viên cài đặt theo docs/huong-dan-vnpay.md";

// Bộ tham số mẫu và chữ ký đúng (tính sẵn theo thuật toán của VNPay)
const SAMPLE = {
  vnp_Version: "2.1.0",
  vnp_Command: "pay",
  vnp_TmnCode: "JADETEST",
  vnp_Amount: "32400000",
  vnp_CurrCode: "VND",
  vnp_TxnRef: "JC12TABC",
  vnp_OrderInfo: "Thanh toan don hang DH-00012",
  vnp_OrderType: "other",
  vnp_Locale: "vn",
  vnp_ReturnUrl: "http://localhost:5500/api/payments/vnpay/return",
  vnp_IpAddr: "127.0.0.1",
  vnp_CreateDate: "20261202153045",
  vnp_ExpireDate: "20261202154545",
};
const SAMPLE_DATA =
  "vnp_Amount=32400000&vnp_Command=pay&vnp_CreateDate=20261202153045&vnp_CurrCode=VND&vnp_ExpireDate=20261202154545" +
  "&vnp_IpAddr=127.0.0.1&vnp_Locale=vn&vnp_OrderInfo=Thanh+toan+don+hang+DH-00012&vnp_OrderType=other" +
  "&vnp_ReturnUrl=http%3A%2F%2Flocalhost%3A5500%2Fapi%2Fpayments%2Fvnpay%2Freturn&vnp_TmnCode=JADETEST&vnp_TxnRef=JC12TABC&vnp_Version=2.1.0";
const SAMPLE_HASH =
  "a940d75fd04fa54a8c899a8ee9f76d77d2d2131073b0d6164d0f661c400007a955972dd7adfcded26878414d8a75a844d6f17407ed547ac9b955f0ef2eb683e8";

let server;
let baseUrl;

test.before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = "http://localhost:" + server.address().port;
});

test.after(() => {
  server.close();
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

// Client giống trình duyệt: giữ cookie đăng nhập + mã CSRF; không tự đi theo chuyển hướng
function createClient() {
  let sid = "";
  let csrf = "";
  async function call(method, url, body) {
    if (method !== "GET" && !csrf) await call("GET", "/api/csrf");
    const headers = { cookie: [sid, csrf && "csrf=" + csrf].filter(Boolean).join("; ") };
    if (method !== "GET") headers["x-csrf-token"] = csrf;
    if (body !== undefined) headers["content-type"] = "application/json";
    const response = await fetch(baseUrl + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    for (const line of response.headers.getSetCookie()) {
      const [name, value] = line.split(";")[0].split("=");
      if (name === "sid") sid = value ? "sid=" + value : "";
      if (name === "csrf" && value) csrf = value;
    }
    const data = await response.json().catch(() => ({}));
    return { status: response.status, data, location: response.headers.get("location") };
  }
  return { get: (url) => call("GET", url), post: (url, body) => call("POST", url, body || {}) };
}

async function loggedIn(email) {
  const client = createClient();
  assert.equal((await client.post("/api/auth/login", { email, password: DEMO_PASSWORD })).status, 200);
  return client;
}

// Tạo một đơn VNPay và giao dịch thanh toán → trả về { order, txnRef, payUrl }
let keyCounter = 0;
async function newVnpayPayment(client) {
  keyCounter += 1;
  const placed = await client.post("/api/orders", {
    items: [{ type: "product", id: 15, quantity: 2 }], recipientName: "Khách Thử", phone: "0901234567",
    delivery: "pickup", payment: "vnpay", clientKey: "pay-test-" + keyCounter + "-" + Date.now(),
  });
  assert.equal(placed.status, 201);
  const created = await client.post("/api/payments/vnpay/create", { orderId: placed.data.order.id });
  assert.equal(created.status, 200, JSON.stringify(created.data));
  const url = new URL(created.data.payUrl);
  return { order: placed.data.order, txnRef: url.searchParams.get("vnp_TxnRef"), payUrl: created.data.payUrl };
}

// Bộ tham số VNPay gửi về (giả lập), ký bằng sign() của sinh viên
function vnpayCallback({ txnRef, amount, responseCode = "00", transactionStatus = "00" }) {
  const params = {
    vnp_Amount: String(amount * 100),
    vnp_BankCode: "NCB",
    vnp_BankTranNo: "VNP14000001",
    vnp_CardType: "ATM",
    vnp_OrderInfo: "Thanh toan don hang",
    vnp_PayDate: "20261202153512",
    vnp_ResponseCode: responseCode,
    vnp_TmnCode: "JADETEST",
    vnp_TransactionNo: "14000001",
    vnp_TransactionStatus: transactionStatus,
    vnp_TxnRef: txnRef,
  };
  params.vnp_SecureHash = vnpay.sign(params);
  return params;
}

const query = (params) => "?" + new URLSearchParams(params).toString();

// ---------- Bước 1–4: server/vnpay.js ----------
test("PAY-01 signData(): sắp xếp tên tăng dần, mã hóa giá trị (khoảng trắng → +), bỏ vnp_SecureHash", { todo: TODO }, () => {
  assert.equal(vnpay.signData(SAMPLE), SAMPLE_DATA);
  assert.equal(vnpay.signData({ ...SAMPLE, vnp_SecureHash: "abc", vnp_SecureHashType: "HmacSHA512" }), SAMPLE_DATA);
});

test("PAY-02 sign(): HMAC-SHA512 hex với khóa bí mật", { todo: TODO }, () => {
  assert.equal(vnpay.sign(SAMPLE), SAMPLE_HASH);
});

test("PAY-03 buildPaymentUrl(): đủ tham số bắt buộc, số tiền × 100, giờ VN, có chữ ký đúng", { todo: TODO }, () => {
  const now = new Date("2026-12-02T08:30:45.000Z"); // 15:30:45 giờ VN
  const url = new URL(vnpay.buildPaymentUrl({ txnRef: "JC12TABC", amount: 324000, orderInfo: "Thanh toan don hang DH-00012", ipAddr: "127.0.0.1", now }));
  assert.equal(url.origin + url.pathname, vnpay.VNPAY.payUrl);
  const p = Object.fromEntries(url.searchParams);
  assert.equal(p.vnp_Amount, "32400000");
  assert.equal(p.vnp_CreateDate, "20261202153045");
  assert.equal(p.vnp_ExpireDate, "20261202154545"); // + 15 phút
  for (const key of ["vnp_Version", "vnp_Command", "vnp_TmnCode", "vnp_CurrCode", "vnp_TxnRef", "vnp_OrderInfo", "vnp_OrderType", "vnp_Locale", "vnp_ReturnUrl", "vnp_IpAddr"]) {
    assert.equal(p[key], SAMPLE[key], key);
  }
  assert.equal(p.vnp_SecureHash, SAMPLE_HASH);
});

test("PAY-04 verifySignature(): đúng → true; sửa số tiền, thiếu chữ ký → false", { todo: TODO }, () => {
  const signed = { ...SAMPLE, vnp_SecureHash: SAMPLE_HASH };
  assert.equal(vnpay.verifySignature(signed), true);
  assert.equal(vnpay.verifySignature({ ...signed, vnp_Amount: "100" }), false);
  assert.equal(vnpay.verifySignature({ ...SAMPLE }), false);
  assert.equal(vnpay.verifySignature({ ...signed, vnp_SecureHash: "abc" }), false);
});

// ---------- Bước 5: server/payments.js → handleVnpayResult ----------
test("PAY-05 IPN thành công: đơn chuyển Đã thanh toán; gọi lại lần 2 không xử lý lại", { todo: TODO }, async () => {
  const client = await loggedIn("kenjiro@example.com");
  const { order, txnRef } = await newVnpayPayment(client);
  const params = vnpayCallback({ txnRef, amount: order.total });

  const first = await client.get("/api/payments/vnpay/ipn" + query(params));
  assert.deepEqual(first.data, { RspCode: "00", Message: "Confirm Success" });
  const paid = db.prepare("SELECT payment_status, paid_at FROM orders WHERE id = ?").get(order.id);
  assert.equal(paid.payment_status, "paid");
  assert.ok(paid.paid_at);
  const txn = db.prepare("SELECT status, transaction_no, response_code FROM payment_transactions WHERE txn_ref = ?").get(txnRef);
  assert.deepEqual({ ...txn }, { status: "success", transaction_no: "14000001", response_code: "00" });

  const again = await client.get("/api/payments/vnpay/ipn" + query(params));
  assert.equal(again.data.RspCode, "02");
});

test("PAY-06 IPN bị giả mạo: sai chữ ký → 97, sai số tiền → 04, mã giao dịch lạ → 01; đơn vẫn chưa thanh toán", { todo: TODO }, async () => {
  const client = await loggedIn("son@example.com");
  const { order, txnRef } = await newVnpayPayment(client);
  const good = vnpayCallback({ txnRef, amount: order.total });

  assert.equal((await client.get("/api/payments/vnpay/ipn" + query({ ...good, vnp_ResponseCode: "00", vnp_Amount: "100" }))).data.RspCode, "97");
  assert.equal((await client.get("/api/payments/vnpay/ipn" + query(vnpayCallback({ txnRef, amount: 1000 })))).data.RspCode, "04");
  assert.equal((await client.get("/api/payments/vnpay/ipn" + query(vnpayCallback({ txnRef: "JC999TXXX", amount: order.total })))).data.RspCode, "01");
  assert.equal(db.prepare("SELECT payment_status FROM orders WHERE id = ?").get(order.id).payment_status, "unpaid");
});

test("PAY-07 Return URL khách hủy (mã 24): giao dịch thất bại, đơn chưa thanh toán, khách thanh toán lại được", { todo: TODO }, async () => {
  const client = await loggedIn("bao@example.com");
  const { order, txnRef } = await newVnpayPayment(client);
  const back = await client.get("/api/payments/vnpay/return" + query(vnpayCallback({ txnRef, amount: order.total, responseCode: "24", transactionStatus: "02" })));
  assert.equal(back.status, 302);
  assert.match(back.location, /^\/payment-result\.html\?order=DH-\d{5}/);
  assert.equal(db.prepare("SELECT status FROM payment_transactions WHERE txn_ref = ?").get(txnRef).status, "failed");
  const view = (await client.get("/api/payments/orders/" + order.id)).data.order;
  assert.deepEqual([view.paymentStatus, view.canPay], ["unpaid", true]);
  // Thanh toán lại tạo giao dịch mới
  assert.equal((await client.post("/api/payments/vnpay/create", { orderId: order.id })).status, 200);
});
