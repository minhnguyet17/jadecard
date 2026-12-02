// ======================================================================
// DỮ LIỆU MẪU DANH MỤC SẢN PHẨM — nạp vào CSDL khi bảng products còn trống
// (lần đầu chạy, sau npm run db:reset, hoặc CSDL cũ từ trước khi có bảng products).
//
// Trường của mỗi sản phẩm:
// - id, name, category, price, image, description: trường chung.
// - comparePrice: giá gốc; lớn hơn price nghĩa là sản phẩm đang giảm giá.
// - setCode / setName: bộ thẻ (nhóm sản phẩm) trên TCGdex, ví dụ "sv08" = Surging Sparks.
//   Diễn đàn dùng setCode để nối hashtag #SurgingSparks với pack / box đang bán.
// - Riêng thẻ lẻ: cardId (mã thẻ TCGdex), number, rarity, variant, condition (NM/LP/MP/HP).
// - stock: tồn kho ban đầu; marketUsd: giá tham khảo TCGplayer (USD) qua TCGdex.
// Giá thẻ lẻ = marketUsd × 26.000, làm tròn 10.000đ. Giá hàng nguyên hộp là giá mẫu.
// Đây là DỮ LIỆU MẪU của đồ án.
//
// Ghi chú dựng lại (30/11/2026): file dữ liệu gốc js/data/products.js không được đưa lên
// GitHub (dòng "data/" trong .gitignore bỏ qua cả thư mục js/data/). Bản này dựng lại từ
// các đoạn còn lưu:
//   - id 1–3: giữ nguyên dữ liệu gốc (giá tham khảo ngày 07/11/2026); riêng tồn kho và
//     marketUsd của id 3 suy ra từ giá bán (30.630.000 ÷ 26.000).
//   - id 4–11: tên, ảnh, mã bộ như bản gốc; bộ, số thẻ, độ hiếm, marketUsd lấy lại từ
//     TCGdex ngày 30/11/2026; mô tả, tình trạng, tồn kho viết lại. Riêng id 7 giữ giá bán
//     gốc 6.270.000đ (trang chủ có nhắc con số này); marketUsd suy ra = 6.270.000 ÷ 26.000.
//   - id 12–15: tên, giá, ảnh, mã bộ như bản gốc; tồn kho id 15 = 40 như bản gốc;
//     mô tả (trừ id 12) và tồn kho còn lại viết lại.
//   - comparePrice (giá gốc trước khuyến mãi) của id 9, 12, 13 là dữ liệu mẫu mới.
// ======================================================================
const { db, transaction, nowIso } = require("./db");

const CATEGORIES = [
  { name: "Thẻ lẻ", kind: "single", description: "Thẻ đơn đã kiểm định, có số thẻ, độ hiếm và tình trạng.", sortOrder: 1 },
  { name: "Hàng nguyên hộp", kind: "sealed", description: "Booster pack, booster box, Elite Trainer Box, tin còn nguyên seal.", sortOrder: 2 },
];

const SEED_PRODUCTS = [
  {
    id: 1,
    name: "Umbreon VMAX (Alt Art)",
    category: "Thẻ lẻ",
    setCode: "swsh7",
    setName: "Evolving Skies",
    price: 60450000,
    comparePrice: null,
    image: "images/cards/swsh7-215.webp",
    description: "Lá \"Moonbreon\" nổi tiếng nhất thời Sword & Shield, tranh minh họa Umbreon ngồi trên mái nhà dưới trăng. Một trong những thẻ hiện đại được săn nhiều nhất.",
    cardId: "swsh7-215",
    number: "215/203",
    rarity: "Secret Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 2324.94,
    stock: 1,
  },
  {
    id: 2,
    name: "Rayquaza VMAX (Alt Art)",
    category: "Thẻ lẻ",
    setCode: "swsh7",
    setName: "Evolving Skies",
    price: 31810000,
    comparePrice: null,
    image: "images/cards/swsh7-218.webp",
    description: "Rayquaza bay giữa bầu trời và cánh rừng, bản minh họa đặc biệt của set Evolving Skies. Tình trạng LP: có vài vết trầy nhẹ ở viền sau.",
    cardId: "swsh7-218",
    number: "218/203",
    rarity: "Secret Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "LP",
    marketUsd: 1223.39,
    stock: 1,
  },
  {
    id: 3,
    name: "Umbreon ex (SIR)",
    category: "Thẻ lẻ",
    setCode: "sv08.5",
    setName: "Prismatic Evolutions",
    price: 30630000,
    comparePrice: null,
    image: "images/cards/sv08.5-161.webp",
    description: "Thẻ đắt nhất của set Prismatic Evolutions, minh họa Umbreon giữa vòng tròn đá quý. Rất khó mở được từ gói.",
    cardId: "sv08.5-161",
    number: "161/131",
    rarity: "Special Illustration Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 1178.08,
    stock: 1,
  },
  {
    id: 4,
    name: "Charizard (Holo)",
    category: "Thẻ lẻ",
    setCode: "base1",
    setName: "Base Set",
    price: 25990000,
    comparePrice: null,
    image: "images/cards/base1-4.webp",
    description: "Charizard của Base Set (1999), lá bài đã làm nên cơn sốt Pokémon TCG đầu tiên. Bản Unlimited, tình trạng LP: mặt holo còn sáng, góc hơi mòn nhẹ.",
    cardId: "base1-4",
    number: "4/102",
    rarity: "Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "LP",
    marketUsd: 999.65,
    stock: 1,
  },
  {
    id: 5,
    name: "Lugia V (Alt Art)",
    category: "Thẻ lẻ",
    setCode: "swsh12",
    setName: "Silver Tempest",
    price: 10690000,
    comparePrice: null,
    image: "images/cards/swsh12-186.webp",
    description: "Lugia V bản minh họa đặc biệt của Silver Tempest, Lugia bay trên những tàn tích cổ. Lá được săn nhiều nhất của set này.",
    cardId: "swsh12-186",
    number: "186/195",
    rarity: "Ultra Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 411,
    stock: 1,
  },
  {
    id: 6,
    name: "Charizard ex (SIR)",
    category: "Thẻ lẻ",
    setCode: "sv03.5",
    setName: "151",
    price: 7440000,
    comparePrice: null,
    image: "images/cards/sv03.5-199.webp",
    description: "Charizard ex bản Special Illustration Rare của set 151, tranh vẽ Charizard bay trên vùng núi lửa. Thẻ chủ lực của set.",
    cardId: "sv03.5-199",
    number: "199/165",
    rarity: "Special Illustration Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 286.23,
    stock: 1,
  },
  {
    id: 7,
    name: "Pikachu ex (SIR)",
    category: "Thẻ lẻ",
    setCode: "sv08",
    setName: "Surging Sparks",
    price: 6270000,
    comparePrice: null,
    image: "images/cards/sv08-238.webp",
    description: "Pikachu ex bản Special Illustration Rare của Surging Sparks. Lá đắt nhất set, rất được người sưu tầm Pikachu săn đón.",
    cardId: "sv08-238",
    number: "238/191",
    rarity: "Special Illustration Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 241.15,
    stock: 1,
  },
  {
    id: 8,
    name: "Greninja ex (SIR)",
    category: "Thẻ lẻ",
    setCode: "sv06",
    setName: "Twilight Masquerade",
    price: 5760000,
    comparePrice: null,
    image: "images/cards/sv06-214.webp",
    description: "Greninja ex bản Special Illustration Rare của Twilight Masquerade, minh họa Greninja giữa làn nước và ánh trăng.",
    cardId: "sv06-214",
    number: "214/167",
    rarity: "Special Illustration Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 221.55,
    stock: 1,
  },
  {
    id: 9,
    name: "Pikachu (Illustration Rare)",
    category: "Thẻ lẻ",
    setCode: "sv03.5",
    setName: "151",
    price: 1260000,
    comparePrice: 1450000,
    image: "images/cards/sv03.5-173.webp",
    description: "Pikachu bản Illustration Rare của set 151, tranh minh họa tràn viền. Lựa chọn dễ tiếp cận cho người mới sưu tầm.",
    cardId: "sv03.5-173",
    number: "173/165",
    rarity: "Illustration Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 48.42,
    stock: 2,
  },
  {
    id: 10,
    name: "Mew ex (Gold)",
    category: "Thẻ lẻ",
    setCode: "sv03.5",
    setName: "151",
    price: 590000,
    comparePrice: null,
    image: "images/cards/sv03.5-205.webp",
    description: "Mew ex bản Hyper Rare viền vàng của set 151. Mặt thẻ ánh kim, hợp để trưng bày.",
    cardId: "sv03.5-205",
    number: "205/165",
    rarity: "Hyper Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 22.78,
    stock: 2,
  },
  {
    id: 11,
    name: "Charizard ex",
    category: "Thẻ lẻ",
    setCode: "sv03.5",
    setName: "151",
    price: 200000,
    comparePrice: null,
    image: "images/cards/sv03.5-006.webp",
    description: "Charizard ex bản thường (Double Rare) của set 151. Dùng tốt trong bộ bài thi đấu, giá mềm.",
    cardId: "sv03.5-006",
    number: "006/165",
    rarity: "Double Rare",
    variant: "Holo",
    language: "Tiếng Anh",
    condition: "NM",
    marketUsd: 7.5,
    stock: 3,
  },
  {
    id: 12,
    name: "Booster Box Surging Sparks",
    category: "Hàng nguyên hộp",
    setCode: "sv08",
    setName: "Surging Sparks",
    price: 3890000,
    comparePrice: 4290000,
    image: "images/sealed/booster-box.svg",
    description: "Hộp 36 gói Surging Sparks bản tiếng Anh, còn nguyên seal. Mỗi gói 10 thẻ.",
    cardId: null,
    number: null,
    rarity: null,
    variant: null,
    language: "Tiếng Anh",
    condition: null,
    marketUsd: null,
    stock: 5,
  },
  {
    id: 13,
    name: "Elite Trainer Box Prismatic Evolutions",
    category: "Hàng nguyên hộp",
    setCode: "sv08.5",
    setName: "Prismatic Evolutions",
    price: 2450000,
    comparePrice: 2790000,
    image: "images/sealed/elite-trainer-box.svg",
    description: "Elite Trainer Box Prismatic Evolutions bản tiếng Anh, còn nguyên seal. Gồm 9 gói booster, phụ kiện chơi và hộp đựng thẻ.",
    cardId: null,
    number: null,
    rarity: null,
    variant: null,
    language: "Tiếng Anh",
    condition: null,
    marketUsd: null,
    stock: 8,
  },
  {
    id: 14,
    name: "Pokémon Tin Scarlet & Violet",
    category: "Hàng nguyên hộp",
    setCode: "sv01",
    setName: "Scarlet & Violet",
    price: 390000,
    comparePrice: null,
    image: "images/sealed/tin.svg",
    description: "Hộp thiếc Scarlet & Violet bản tiếng Anh, còn nguyên seal. Gồm booster pack và một thẻ promo, hợp làm quà tặng.",
    cardId: null,
    number: null,
    rarity: null,
    variant: null,
    language: "Tiếng Anh",
    condition: null,
    marketUsd: null,
    stock: 15,
  },
  {
    id: 15,
    name: "Booster Pack Surging Sparks",
    category: "Hàng nguyên hộp",
    setCode: "sv08",
    setName: "Surging Sparks",
    price: 120000,
    comparePrice: null,
    image: "images/sealed/booster-pack.svg",
    description: "Một gói booster Surging Sparks bản tiếng Anh, 10 thẻ ngẫu nhiên. Cách rẻ nhất để thử vận may săn Pikachu ex.",
    cardId: null,
    number: null,
    rarity: null,
    variant: null,
    language: "Tiếng Anh",
    condition: null,
    marketUsd: null,
    stock: 40,
  },
];

// Nạp danh mục, bộ thẻ, sản phẩm và tồn kho nếu bảng products còn trống.
// Giữ nguyên id sản phẩm như dữ liệu cũ để đơn hàng / giỏ hàng cũ vẫn khớp.
function seedCatalog() {
  if (db.prepare("SELECT COUNT(*) AS n FROM products").get().n > 0) return false;
  const now = nowIso();
  transaction(() => {
    const insertCategory = db.prepare(
      "INSERT OR IGNORE INTO categories (name, kind, description, sort_order, created_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (const c of CATEGORIES) insertCategory.run(c.name, c.kind, c.description, c.sortOrder, now);

    const insertSet = db.prepare("INSERT OR IGNORE INTO card_sets (code, name, created_at) VALUES (?, ?, ?)");
    for (const p of SEED_PRODUCTS) if (p.setCode) insertSet.run(p.setCode, p.setName, now);

    const categoryId = db.prepare("SELECT id FROM categories WHERE name = ?");
    const setId = db.prepare("SELECT id FROM card_sets WHERE code = ?");
    const insertProduct = db.prepare(
      `INSERT INTO products (id, name, category_id, set_id, price, compare_price, image, description, card_id, number,
         rarity, variant, language, condition, market_usd, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const insertStock = db.prepare("INSERT OR IGNORE INTO product_stock (product_id, stock) VALUES (?, ?)");
    for (const p of SEED_PRODUCTS) {
      insertProduct.run(
        p.id, p.name, categoryId.get(p.category).id, p.setCode ? setId.get(p.setCode).id : null,
        p.price, p.comparePrice, p.image, p.description, p.cardId, p.number,
        p.rarity, p.variant, p.language, p.condition, p.marketUsd, now, now
      );
      insertStock.run(p.id, p.stock);
    }
  });
  return true;
}

module.exports = { seedCatalog, SEED_PRODUCTS, CATEGORIES };
