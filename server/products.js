// ======================================================================
// SẢN PHẨM CỦA SHOP PHÍA SERVER
// Sản phẩm lưu trong CSDL (bảng products, categories, card_sets). Admin thêm / sửa / ẩn
// ở trang admin-products.html. Server dùng các hàm dưới đây để:
//   - lấy tên, giá thật khi tạo đơn hàng (không tin giá trình duyệt gửi lên);
//   - sinh file js/data/products.js cho giao diện (mảng `products` như trước, xem app.js).
// Tồn kho nằm ở bảng product_stock: trừ khi Admin xác nhận đơn, hoàn khi hủy đơn (F20, PB12).
// ======================================================================
const { db, nowIso } = require("./db");
const { seedCatalog } = require("./seed-products");
const { seedPromotions } = require("./seed-promo");

// CSDL mới, hoặc CSDL cũ chưa có bảng products / vouchers → nạp dữ liệu mẫu
seedCatalog();
seedPromotions();

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, c.kind AS category_kind, s.code AS set_code, s.name AS set_name,
         COALESCE(st.stock, 0) AS stock,
         (SELECT ROUND(AVG(r.stars), 1) FROM product_reviews r WHERE r.product_id = p.id AND r.hidden = 0) AS rating_avg,
         (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = p.id AND r.hidden = 0) AS rating_count,
         (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi JOIN orders od ON od.id = oi.order_id
           WHERE oi.kind = 'product' AND oi.product_id = p.id AND od.status <> 'cancelled') AS sold_count
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN card_sets s ON s.id = p.set_id
  LEFT JOIN product_stock st ON st.product_id = p.id`;

// Một dòng CSDL → đối tượng sản phẩm, cùng tên trường mà giao diện vẫn dùng (products[i].set, .setId...)
// Giá hiện hành: đang giảm giá thì là price; giảm giá có hạn (flash sale) mà đã hết hạn
// thì tự quay về giá gốc compare_price — không cần ai sửa tay.
function toProduct(row) {
  const saleOver = Boolean(row.sale_ends_at && row.sale_ends_at <= nowIso());
  const price = saleOver && row.compare_price ? row.compare_price : row.price;
  const onSale = !saleOver && row.compare_price && row.compare_price > row.price;
  return {
    id: row.id,
    name: row.name,
    price,
    comparePrice: onSale ? row.compare_price : null,
    discountPercent: onSale ? Math.round((1 - row.price / row.compare_price) * 100) : 0,
    saleEndsAt: onSale ? row.sale_ends_at : null, // có giá trị = flash sale đang chạy
    rawPrice: row.price, // giá lưu trong CSDL (form Admin cần)
    rawComparePrice: row.compare_price,
    rawSaleEndsAt: row.sale_ends_at,
    ratingAvg: row.rating_avg,
    ratingCount: row.rating_count,
    soldCount: row.sold_count, // số đã bán (đơn chưa hủy) → mục "Bán chạy"
    createdAt: row.created_at,
    category: row.category_name,
    categoryId: row.category_id,
    isSingle: row.category_kind === "single",
    image: row.image,
    description: row.description,
    cardId: row.card_id,
    setId: row.set_code,
    set: row.set_name,
    number: row.number,
    rarity: row.rarity,
    variant: row.variant,
    language: row.language,
    condition: row.condition,
    stock: row.stock,
    marketUsd: row.market_usd,
    active: row.active === 1,
  };
}

// Sản phẩm đang bán (active = 1). includeHidden = true khi Admin xem.
function listProducts({ includeHidden = false } = {}) {
  const where = includeHidden ? "" : " WHERE p.active = 1";
  return db.prepare(PRODUCT_SELECT + where + " ORDER BY c.sort_order, p.id").all().map(toProduct);
}

// Tìm sản phẩm đang bán theo id (sản phẩm bị ẩn coi như không còn bán)
function findProduct(id) {
  const row = db.prepare(PRODUCT_SELECT + " WHERE p.id = ? AND p.active = 1").get(Number(id));
  return row ? toProduct(row) : undefined;
}

function getStock(productId) {
  const row = db.prepare("SELECT stock FROM product_stock WHERE product_id = ?").get(productId);
  return row ? row.stock : 0;
}

// Nội dung file js/data/products.js gửi cho trình duyệt
function productsScript() {
  const list = listProducts().map(({ active, rawPrice, rawComparePrice, rawSaleEndsAt, ...product }) => product);
  // Chặn chuỗi "</script>" trong dữ liệu (phòng khi file được nhúng thẳng vào HTML)
  const json = JSON.stringify(list, null, 2).replace(/</g, "\\u003c");
  return (
    "// File này do server sinh ra từ CSDL (server/products.js). Không sửa tay.\n" +
    "// Sửa sản phẩm ở trang Quản trị → Sản phẩm (admin-products.html).\n" +
    "const products = " + json + ";\n"
  );
}

module.exports = { PRODUCT_SELECT, toProduct, listProducts, findProduct, getStock, productsScript };
