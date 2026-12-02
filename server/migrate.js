// ======================================================================
// NÂNG CẤP CSDL CŨ (migration) — chạy mỗi lần mở CSDL, ngay sau schema.sql
// schema.sql chỉ TẠO bảng còn thiếu ("IF NOT EXISTS"), không sửa bảng đã có. Với CSDL tạo từ
// phiên bản trước, file này bổ sung phần thay đổi. Mọi bước đều kiểm tra trước nên chạy lại
// bao nhiêu lần cũng không sao, và không làm mất dữ liệu.
//
// Thay đổi 12/2026 (xem CHANGELOG.md):
//   1. users: thêm phone, address, ship_region (thông tin nhận hàng mặc định của khách)
//   2. products: thêm sale_ends_at (thời điểm kết thúc giảm giá / flash sale)
//   3. orders: cho phép payment = 'vnpay'; thêm voucher_id, voucher_code, discount,
//      ship_region, paid_at. Cột CHECK của SQLite không sửa được bằng ALTER TABLE, nên phải
//      tạo bảng mới → chép dữ liệu → đổi tên (quy trình 12 bước trong tài liệu SQLite).
// ======================================================================
const fs = require("node:fs");
const path = require("node:path");

function columns(db, table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
}

function addColumn(db, table, name, definition) {
  if (!columns(db, table).includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
}

// Lấy câu CREATE TABLE orders mới nhất ngay trong schema.sql (một nguồn duy nhất)
function ordersCreateSql() {
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  const match = schema.match(/CREATE TABLE IF NOT EXISTS orders \([\s\S]*?\n\);/);
  if (!match) throw new Error("Không tìm thấy bảng orders trong schema.sql");
  return match[0].replace("CREATE TABLE IF NOT EXISTS orders", "CREATE TABLE orders_new");
}

function rebuildOrders(db) {
  const current = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'").get();
  if (!current || current.sql.includes("'vnpay'")) return false; // đã là bản mới

  db.exec("PRAGMA foreign_keys = OFF"); // phải tắt NGOÀI giao dịch, nếu không DROP TABLE bị chặn
  try {
    db.exec("BEGIN");
    db.exec(ordersCreateSql());
    const keep = columns(db, "orders").filter((name) => columns(db, "orders_new").includes(name)).join(", ");
    db.exec(`INSERT INTO orders_new (${keep}) SELECT ${keep} FROM orders`);
    db.exec("DROP TABLE orders");
    db.exec("ALTER TABLE orders_new RENAME TO orders");
    db.exec("CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)");
    const broken = db.prepare("PRAGMA foreign_key_check").all();
    if (broken.length) throw new Error("Khóa ngoại sai sau khi nâng cấp bảng orders: " + JSON.stringify(broken.slice(0, 3)));
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  return true;
}

function migrate(db) {
  addColumn(db, "users", "phone", "TEXT NOT NULL DEFAULT ''");
  addColumn(db, "users", "address", "TEXT NOT NULL DEFAULT ''");
  addColumn(db, "users", "ship_region", "TEXT NOT NULL DEFAULT ''");
  addColumn(db, "products", "sale_ends_at", "TEXT");
  if (rebuildOrders(db)) console.log("Đã nâng cấp bảng orders (VNPay, voucher, phí ship theo khu vực).");
}

module.exports = { migrate };
