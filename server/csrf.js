// ======================================================================
// CHỐNG CSRF (Cross-Site Request Forgery) — kiểu "double-submit cookie"
// Tình huống tấn công: khách đang đăng nhập JadeCard, mở một trang web lạ; trang đó tự gửi form
// POST tới jadecard.vn/api/... — trình duyệt tự kèm cookie đăng nhập nên server tưởng khách tự làm.
// Cách chặn (2 lớp, cộng thêm cookie phiên SameSite=Lax đã có):
//   1. Server phát một mã ngẫu nhiên trong cookie "csrf" (JavaScript của chính JadeCard đọc được).
//      Mọi yêu cầu thay đổi dữ liệu (POST/PUT/PATCH/DELETE) phải gửi lại mã đó trong header
//      X-CSRF-Token. Trang web lạ không đọc được cookie của JadeCard nên không biết mã.
//   2. Nếu trình duyệt gửi header Origin thì Origin phải đúng là website này.
// GET không đổi dữ liệu nên không cần mã (VNPay gọi return URL / IPN bằng GET).
// ======================================================================
const crypto = require("node:crypto");
const config = require("./config");
const { ApiError } = require("./errors");

const COOKIE_NAME = "csrf";
const HEADER_NAME = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function sameToken(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function csrfProtection(req, res, next) {
  let token = req.cookies[COOKIE_NAME];
  if (!/^[a-f0-9]{64}$/.test(token || "")) {
    token = crypto.randomBytes(32).toString("hex");
    res.cookie(COOKIE_NAME, token, { sameSite: "lax", secure: config.isProduction, path: "/", httpOnly: false });
    req.cookies[COOKIE_NAME] = token;
  }
  req.csrfToken = token;
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get("origin");
  if (origin) {
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      host = "";
    }
    if (host !== req.get("host")) throw new ApiError(403, "Yêu cầu đến từ trang web khác bị chặn.", { code: "CSRF_ORIGIN" });
  }
  if (!sameToken(req.get(HEADER_NAME) || "", token)) {
    throw new ApiError(403, "Phiên làm việc không hợp lệ, hãy tải lại trang rồi thử lại.", { code: "CSRF" });
  }
  next();
}

module.exports = { csrfProtection, COOKIE_NAME, HEADER_NAME };
