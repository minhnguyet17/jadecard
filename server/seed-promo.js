// ======================================================================
// DỮ LIỆU MẪU KHUYẾN MÃI: voucher, banner slider trang chủ, 2 sản phẩm flash sale
// Nạp khi bảng vouchers còn trống (CSDL mới, hoặc CSDL cũ trước khi có chức năng này).
// Ngày tháng tính theo lúc nạp để lúc demo voucher / banner luôn đang hiệu lực.
// ======================================================================
const { db, transaction, nowIso } = require("./db");

const DAY = 24 * 60 * 60 * 1000;

const VOUCHERS = [
  { code: "JADE10", description: "Giảm 10% cho đơn từ 300.000 ₫, tối đa 100.000 ₫.", type: "percent", value: 10, maxDiscount: 100000, minOrder: 300000, from: -1, to: 30, usageLimit: 100, perUser: 1, audience: "all" },
  { code: "NEWBIE50K", description: "Khách mới: giảm 50.000 ₫ cho đơn đầu tiên từ 200.000 ₫.", type: "fixed", value: 50000, maxDiscount: null, minOrder: 200000, from: -1, to: 60, usageLimit: null, perUser: 1, audience: "new" },
  { code: "SPARKS15", description: "Tuần lễ Surging Sparks: giảm 15%, tối đa 300.000 ₫, chỉ 20 lượt.", type: "percent", value: 15, maxDiscount: 300000, minOrder: 1000000, from: -1, to: 7, usageLimit: 20, perUser: 2, audience: "all" },
  { code: "BLACKFRIDAY", description: "Mã đã hết hạn (dùng để thử trường hợp lỗi).", type: "percent", value: 20, maxDiscount: 200000, minOrder: 0, from: -10, to: -2, usageLimit: null, perUser: 1, audience: "all" },
];

const BANNERS = [
  { title: "Flash sale hàng nguyên hộp", subtitle: "Booster Box và Elite Trainer Box giảm đến 12%, số lượng có hạn.", image: "images/sealed/booster-box.svg", link: "products.html?sale=1", voucherCode: null, sort: 1 },
  { title: "Giảm 10% toàn bộ hàng của shop", subtitle: "Nhập mã khi thanh toán, áp dụng cho đơn từ 300.000 ₫.", image: "images/sealed/elite-trainer-box.svg", link: "products.html", voucherCode: "JADE10", sort: 2 },
  { title: "Có thẻ hiếm? Bán lại ngay tại JadeCard", subtitle: "Check giá bằng ảnh chụp, ký gửi và nhận tiền tại quầy.", image: "images/cards/sv08-238.webp", link: "consign.html", voucherCode: null, sort: 3 },
];

// Sản phẩm đang flash sale (đã có giá gốc trong seed-products.js): kết thúc sau 3 ngày
const FLASH_SALE_PRODUCT_IDS = [12, 13];

function seedPromotions() {
  if (db.prepare("SELECT COUNT(*) AS n FROM vouchers").get().n > 0) return false;
  const now = Date.now();
  const at = (days) => new Date(now + days * DAY).toISOString();
  transaction(() => {
    const insertVoucher = db.prepare(
      `INSERT INTO vouchers (code, description, type, value, max_discount, min_order, starts_at, ends_at, usage_limit, per_user_limit, audience, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (const v of VOUCHERS) {
      insertVoucher.run(v.code, v.description, v.type, v.value, v.maxDiscount, v.minOrder, at(v.from), at(v.to), v.usageLimit, v.perUser, v.audience, nowIso());
    }
    const insertBanner = db.prepare(
      `INSERT INTO promotions (title, subtitle, image, link, voucher_code, starts_at, ends_at, sort_order, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (const b of BANNERS) insertBanner.run(b.title, b.subtitle, b.image, b.link, b.voucherCode, at(-1), at(30), b.sort, nowIso());
    const setSale = db.prepare("UPDATE products SET sale_ends_at = ? WHERE id = ? AND compare_price IS NOT NULL");
    for (const id of FLASH_SALE_PRODUCT_IDS) setSale.run(at(3), id);
  });
  return true;
}

module.exports = { seedPromotions };
