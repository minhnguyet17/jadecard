// ======================================================================
// API QUẢN TRỊ DANH MỤC SẢN PHẨM — chỉ Admin
//   GET    /api/admin/products                 tất cả sản phẩm (cả đang ẩn) + danh mục + bộ thẻ
//   POST   /api/admin/products                 thêm sản phẩm (form có thể kèm 1 ảnh)
//   PUT    /api/admin/products/:id             sửa sản phẩm (ảnh mới không bắt buộc)
//   POST   /api/admin/products/:id/visibility  ẩn / hiện ({ active: true|false })
//   DELETE /api/admin/products/:id             xóa hẳn: chỉ khi chưa từng có trong đơn hàng
//   POST / PUT / DELETE /api/admin/categories[/:id]   danh mục
//   POST / PUT / DELETE /api/admin/sets[/:id]         nhóm sản phẩm (bộ thẻ)
// Quy tắc: sản phẩm đã có trong đơn hàng không xóa được (đơn cũ cần giữ tham chiếu) → chỉ ẩn.
// Danh mục / bộ thẻ còn sản phẩm thì không xóa được.
// ======================================================================
const express = require("express");
const { db, transaction, nowIso } = require("../db");
const { ApiError } = require("../errors");
const { requireRole } = require("../session");
const { uploadImages, checkImages, saveImages } = require("../uploads");
const { PRODUCT_SELECT, toProduct, listProducts } = require("../products");
const cards = require("../cards");
const v = require("../validate");

const router = express.Router();
router.use("/admin", requireRole("admin"));

const MAX_PRICE = 1000000000; // 1 tỷ đồng

function findRow(table, id, label) {
  const rowId = v.toPositiveInt(id);
  const row = rowId && db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(rowId);
  if (!row) throw new ApiError(404, `Không tìm thấy ${label} này.`);
  return row;
}

// "2026-12-10T20:00" (giờ Việt Nam, từ ô datetime-local) hoặc chuỗi ISO đầy đủ → ISO giờ UTC
function parseVnDateTime(value, field) {
  const text = String(value).trim();
  const date = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text) ? text + ":00+07:00" : text);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, "Thời gian không hợp lệ.", { field });
  return date.toISOString();
}

function optionalText(value, options) {
  const text = String(value ?? "").trim();
  return text ? v.cleanText(text, options) : null;
}

function wholeNumber(value, { field, label, min, max }) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new ApiError(400, `${label} phải là số nguyên từ ${min.toLocaleString("vi-VN")} đến ${max.toLocaleString("vi-VN")}.`, { field });
  }
  return number;
}

// Đọc và kiểm tra dữ liệu sản phẩm gửi lên (dùng cho cả thêm và sửa)
function readProduct(body) {
  const category = findRow("categories", body.categoryId, "danh mục");
  const setId = body.setId ? findRow("card_sets", body.setId, "bộ thẻ").id : null;
  const price = wholeNumber(body.price, { field: "price", label: "Giá bán", min: 1000, max: MAX_PRICE });
  const comparePrice = String(body.comparePrice ?? "").trim() === ""
    ? null
    : wholeNumber(body.comparePrice, { field: "comparePrice", label: "Giá gốc", min: 1000, max: MAX_PRICE });
  if (comparePrice !== null && comparePrice <= price) {
    throw new ApiError(400, "Giá gốc phải lớn hơn giá bán (hoặc để trống nếu không giảm giá).", { field: "comparePrice" });
  }
  // Flash sale: giảm giá đến một thời điểm. Ô nhập trên form là giờ Việt Nam ("2026-12-10T20:00").
  let saleEndsAt = null;
  if (String(body.saleEndsAt ?? "").trim()) {
    if (comparePrice === null) throw new ApiError(400, "Muốn đặt hạn giảm giá thì cần nhập Giá gốc.", { field: "saleEndsAt" });
    saleEndsAt = parseVnDateTime(body.saleEndsAt, "saleEndsAt");
  }
  const data = {
    name: v.cleanText(body.name, { field: "name", label: "Tên sản phẩm", min: 3, max: 120 }),
    categoryId: category.id,
    setId,
    price,
    comparePrice,
    saleEndsAt,
    description: v.cleanText(body.description, { field: "description", label: "Mô tả", min: 0, max: 1000 }),
    language: v.cleanText(body.language || "Tiếng Anh", { field: "language", label: "Ngôn ngữ", max: 30 }),
    stock: wholeNumber(body.stock, { field: "stock", label: "Tồn kho", min: 0, max: 100000 }),
    cardId: null, number: null, rarity: null, variant: null, condition: null, marketUsd: null,
  };
  if (category.kind === "single") {
    // Thẻ lẻ cần đủ thông tin để khách biết chính xác lá nào, tình trạng ra sao
    if (!setId) throw new ApiError(400, "Thẻ lẻ cần chọn bộ thẻ.", { field: "setId" });
    data.cardId = optionalText(body.cardId, { field: "cardId", label: "Mã thẻ TCGdex", max: 40 });
    if (data.cardId && !/^[A-Za-z0-9.]+-[A-Za-z0-9]+$/.test(data.cardId)) {
      throw new ApiError(400, 'Mã thẻ TCGdex có dạng "sv08-238".', { field: "cardId" });
    }
    data.number = v.cleanText(body.number, { field: "number", label: "Số thẻ", max: 20 });
    data.rarity = optionalText(body.rarity, { field: "rarity", label: "Độ hiếm", max: 40 });
    data.variant = optionalText(body.variant, { field: "variant", label: "Biến thể", max: 30 });
    data.condition = cards.checkCondition(body.condition);
    if (String(body.marketUsd ?? "").trim() !== "") {
      const usd = Number(body.marketUsd);
      if (!Number.isFinite(usd) || usd < 0 || usd > 1000000) throw new ApiError(400, "Giá tham khảo USD không hợp lệ.", { field: "marketUsd" });
      data.marketUsd = Math.round(usd * 100) / 100;
    }
  }
  return data;
}

// Ảnh: tải lên 1 file (ô "images"), hoặc giữ đường dẫn ảnh có sẵn trong thư mục images/
function readImage(req, fallback) {
  const files = req.files || [];
  if (files.length) return saveImages(checkImages(files.slice(0, 1)), "products")[0];
  const path = String(req.body.image || "").trim();
  if (path) {
    if (!/^(images\/[a-z0-9/_.-]+|\/uploads\/products\/[a-f0-9]+\.(jpg|png|webp))$/i.test(path) || path.includes("..")) {
      throw new ApiError(400, "Đường dẫn ảnh không hợp lệ.", { field: "images" });
    }
    return path;
  }
  if (fallback) return fallback;
  throw new ApiError(400, "Cần một ảnh sản phẩm.", { field: "images" });
}

function productById(id) {
  return toProduct(db.prepare(PRODUCT_SELECT + " WHERE p.id = ?").get(id));
}

// ---------- Sản phẩm ----------
router.get("/admin/products", (req, res) => {
  const soldOf = db.prepare(
    `SELECT COALESCE(SUM(oi.quantity), 0) AS n FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE oi.kind = 'product' AND oi.product_id = ? AND o.status <> 'cancelled'`
  );
  res.json({
    products: listProducts({ includeHidden: true }).map((p) => ({ ...p, sold: soldOf.get(p.id).n })),
    categories: db
      .prepare("SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count FROM categories c ORDER BY sort_order, id")
      .all(),
    sets: db
      .prepare("SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.set_id = s.id) AS product_count FROM card_sets s ORDER BY name")
      .all(),
    conditions: cards.CONDITIONS,
  });
});

router.post("/admin/products", uploadImages(1), (req, res) => {
  const data = readProduct(req.body);
  const image = readImage(req, null);
  const now = nowIso();
  const id = transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO products (name, category_id, set_id, price, compare_price, sale_ends_at, image, description, card_id, number, rarity,
           variant, language, condition, market_usd, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(data.name, data.categoryId, data.setId, data.price, data.comparePrice, data.saleEndsAt, image, data.description, data.cardId, data.number,
        data.rarity, data.variant, data.language, data.condition, data.marketUsd, now, now);
    const newId = Number(result.lastInsertRowid);
    db.prepare("INSERT INTO product_stock (product_id, stock) VALUES (?, ?)").run(newId, data.stock);
    return newId;
  });
  res.status(201).json({ product: productById(id) });
});

router.put("/admin/products/:id", uploadImages(1), (req, res) => {
  const row = findRow("products", req.params.id, "sản phẩm");
  const data = readProduct(req.body);
  const image = readImage(req, row.image);
  transaction(() => {
    db.prepare(
      `UPDATE products SET name = ?, category_id = ?, set_id = ?, price = ?, compare_price = ?, sale_ends_at = ?, image = ?, description = ?,
         card_id = ?, number = ?, rarity = ?, variant = ?, language = ?, condition = ?, market_usd = ?, updated_at = ?
       WHERE id = ?`
    ).run(data.name, data.categoryId, data.setId, data.price, data.comparePrice, data.saleEndsAt, image, data.description,
      data.cardId, data.number, data.rarity, data.variant, data.language, data.condition, data.marketUsd, nowIso(), row.id);
    db.prepare("INSERT INTO product_stock (product_id, stock) VALUES (?, ?) ON CONFLICT(product_id) DO UPDATE SET stock = excluded.stock")
      .run(row.id, data.stock);
  });
  res.json({ product: productById(row.id) });
});

router.post("/admin/products/:id/visibility", (req, res) => {
  const row = findRow("products", req.params.id, "sản phẩm");
  db.prepare("UPDATE products SET active = ?, updated_at = ? WHERE id = ?").run(req.body.active === true ? 1 : 0, nowIso(), row.id);
  res.json({ product: productById(row.id) });
});

router.delete("/admin/products/:id", (req, res) => {
  const row = findRow("products", req.params.id, "sản phẩm");
  if (db.prepare("SELECT 1 FROM order_items WHERE kind = 'product' AND product_id = ?").get(row.id)) {
    throw new ApiError(409, "Sản phẩm đã có trong đơn hàng nên không xóa được (đơn cũ cần giữ thông tin). Hãy chọn Ẩn.");
  }
  transaction(() => {
    db.prepare("DELETE FROM product_stock WHERE product_id = ?").run(row.id);
    db.prepare("DELETE FROM products WHERE id = ?").run(row.id);
  });
  res.json({ ok: true });
});

// ---------- Danh mục ----------
function readCategory(body) {
  return {
    name: v.cleanText(body.name, { field: "name", label: "Tên danh mục", min: 2, max: 50 }),
    kind: body.kind === "single" ? "single" : "sealed",
    description: v.cleanText(body.description, { field: "description", label: "Mô tả", min: 0, max: 300 }),
    sortOrder: wholeNumber(body.sortOrder ?? 0, { field: "sortOrder", label: "Thứ tự", min: 0, max: 999 }),
  };
}

function checkUniqueName(table, name, exceptId, label) {
  if (db.prepare(`SELECT 1 FROM ${table} WHERE name = ? COLLATE NOCASE AND id <> ?`).get(name, exceptId || 0)) {
    throw new ApiError(409, `Đã có ${label} tên "${name}".`, { field: "name" });
  }
}

router.post("/admin/categories", (req, res) => {
  const data = readCategory(req.body);
  checkUniqueName("categories", data.name, 0, "danh mục");
  const result = db
    .prepare("INSERT INTO categories (name, kind, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(data.name, data.kind, data.description, data.sortOrder, nowIso());
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

router.put("/admin/categories/:id", (req, res) => {
  const row = findRow("categories", req.params.id, "danh mục");
  const data = readCategory(req.body);
  checkUniqueName("categories", data.name, row.id, "danh mục");
  // Đổi loại danh mục khi đã có sản phẩm sẽ làm thẻ lẻ thiếu / thừa thông tin → không cho
  if (data.kind !== row.kind && db.prepare("SELECT 1 FROM products WHERE category_id = ?").get(row.id)) {
    throw new ApiError(400, "Danh mục đã có sản phẩm nên không đổi loại được.", { field: "kind" });
  }
  db.prepare("UPDATE categories SET name = ?, kind = ?, description = ?, sort_order = ? WHERE id = ?")
    .run(data.name, data.kind, data.description, data.sortOrder, row.id);
  res.json({ ok: true });
});

router.delete("/admin/categories/:id", (req, res) => {
  const row = findRow("categories", req.params.id, "danh mục");
  if (db.prepare("SELECT 1 FROM products WHERE category_id = ?").get(row.id)) {
    throw new ApiError(409, "Danh mục còn sản phẩm nên không xóa được. Hãy chuyển sản phẩm sang danh mục khác trước.");
  }
  db.prepare("DELETE FROM categories WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

// ---------- Nhóm sản phẩm (bộ thẻ) ----------
function readSet(body) {
  const code = String(body.code || "").trim();
  if (!/^[A-Za-z0-9.]{2,20}$/.test(code)) throw new ApiError(400, 'Mã bộ gồm 2–20 chữ, số hoặc dấu chấm, ví dụ "sv08".', { field: "code" });
  return { code, name: v.cleanText(body.name, { field: "name", label: "Tên bộ thẻ", min: 2, max: 60 }) };
}

function checkUniqueCode(code, exceptId) {
  if (db.prepare("SELECT 1 FROM card_sets WHERE code = ? COLLATE NOCASE AND id <> ?").get(code, exceptId || 0)) {
    throw new ApiError(409, `Đã có bộ thẻ mã "${code}".`, { field: "code" });
  }
}

router.post("/admin/sets", (req, res) => {
  const data = readSet(req.body);
  checkUniqueCode(data.code, 0);
  const result = db.prepare("INSERT INTO card_sets (code, name, created_at) VALUES (?, ?, ?)").run(data.code, data.name, nowIso());
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

router.put("/admin/sets/:id", (req, res) => {
  const row = findRow("card_sets", req.params.id, "bộ thẻ");
  const data = readSet(req.body);
  checkUniqueCode(data.code, row.id);
  db.prepare("UPDATE card_sets SET code = ?, name = ? WHERE id = ?").run(data.code, data.name, row.id);
  res.json({ ok: true });
});

router.delete("/admin/sets/:id", (req, res) => {
  const row = findRow("card_sets", req.params.id, "bộ thẻ");
  if (db.prepare("SELECT 1 FROM products WHERE set_id = ?").get(row.id)) {
    throw new ApiError(409, "Bộ thẻ còn sản phẩm nên không xóa được.");
  }
  db.prepare("DELETE FROM card_sets WHERE id = ?").run(row.id);
  res.json({ ok: true });
});

module.exports = router;
module.exports.parseVnDateTime = parseVnDateTime;
