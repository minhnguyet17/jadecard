// ======================================================================
// TRANG DANH SÁCH SẢN PHẨM (products.html)
// Hiển thị sản phẩm từ mảng `products` (server sinh từ CSDL), kết hợp tìm kiếm + lọc + sắp xếp.
// Bộ lọc (7 thuộc tính): từ khóa · danh mục · bộ thẻ · tình trạng thẻ lẻ · khoảng giá ·
//   còn hàng / đang giảm giá · đánh giá từ 4★.  Sắp xếp: 8 cách.
// Đường dẫn hỗ trợ sẵn: ?q=pikachu  ?category=sealed|single  ?sale=1
// ======================================================================

const productList = document.getElementById("product-list");
const resultCount = document.getElementById("result-count");
const emptyMessage = document.getElementById("empty-message");
const keywordInput = document.getElementById("filter-keyword");
const categoryBox = document.getElementById("filter-category");
const setSelect = document.getElementById("filter-set");
const conditionBox = document.getElementById("filter-condition");
const priceSelect = document.getElementById("filter-price");
const inStockBox = document.getElementById("filter-instock");
const saleBox = document.getElementById("filter-sale");
const ratingBox = document.getElementById("filter-rating");
const sortSelect = document.getElementById("sort");
const resetButton = document.getElementById("filter-reset");
const filters = document.getElementById("filters");
const filterToggle = document.getElementById("filter-toggle");

// Thẻ sản phẩm được tạo bằng createProductCard() trong js/product-card.js (dùng chung với trang chủ)
function renderProducts(list) {
  productList.innerHTML = list.map(function (product) {
    return createProductCard(product, "h2");
  }).join("");
  resultCount.textContent = "Hiển thị " + list.length + " / " + products.length + " sản phẩm";
  emptyMessage.classList.toggle("hidden", list.length > 0);
}

function selectedCategory() {
  const checked = categoryBox.querySelector('input[name="category"]:checked');
  return checked ? checked.value : "";
}

function selectedConditions() {
  return Array.from(conditionBox.querySelectorAll("input:checked")).map(function (box) {
    return box.value;
  });
}

// Bỏ dấu tiếng Việt để tìm "the le" cũng ra "Thẻ lẻ"
function plain(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}

// Lọc + sắp xếp, trả về MẢNG MỚI (không sửa mảng products gốc)
function getFilteredProducts() {
  const keyword = plain(keywordInput.value.trim());
  const category = selectedCategory();
  const setName = setSelect.value;
  const conditions = selectedConditions();
  const priceRange = priceSelect.value.split("-");
  const minPrice = Number(priceRange[0]) || 0;
  const maxPrice = priceRange[1] ? Number(priceRange[1]) : Infinity;

  const result = products.filter(function (product) {
    const matchKeyword = keyword === "" ||
      plain(product.name).includes(keyword) ||
      plain(product.set).includes(keyword) ||
      (product.number !== null && product.number.includes(keyword));
    const matchCategory = category === "" || String(product.categoryId) === category;
    const matchSet = setName === "" || product.set === setName;
    // Lọc tình trạng chỉ áp dụng cho thẻ lẻ; hàng nguyên hộp luôn "mới"
    const matchCondition = conditions.length === 0 || (product.isSingle && conditions.includes(product.condition));
    const matchPrice = product.price >= minPrice && product.price < maxPrice;
    const matchStock = !inStockBox.checked || product.stock > 0;
    const matchSale = !saleBox.checked || product.comparePrice !== null;
    const matchRating = !ratingBox.checked || (product.ratingAvg !== null && product.ratingAvg >= 4);
    return matchKeyword && matchCategory && matchSet && matchCondition && matchPrice && matchStock && matchSale && matchRating;
  });

  const sorters = {
    "price-asc": function (a, b) { return a.price - b.price; },
    "price-desc": function (a, b) { return b.price - a.price; },
    newest: function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id; },
    "best-selling": function (a, b) { return b.soldCount - a.soldCount; },
    discount: function (a, b) { return b.discountPercent - a.discountPercent; },
    rating: function (a, b) { return (b.ratingAvg || 0) - (a.ratingAvg || 0) || b.ratingCount - a.ratingCount; },
    name: function (a, b) { return a.name.localeCompare(b.name, "vi"); },
  };
  if (sorters[sortSelect.value]) result.sort(sorters[sortSelect.value]);
  return result;
}

function updateList() {
  renderProducts(getFilteredProducts());
}

// Danh mục và set lấy từ chính dữ liệu (Admin thêm danh mục / bộ thẻ là tự hiện, không sửa HTML)
function fillFilterOptions() {
  const categories = [];
  products.forEach(function (product) {
    if (!categories.some(function (c) { return c.id === product.categoryId; })) {
      categories.push({ id: product.categoryId, name: product.category, isSingle: product.isSingle });
    }
  });
  categoryBox.innerHTML =
    '<label><input type="radio" name="category" value="" checked> Tất cả</label>' +
    categories.map(function (c) {
      const count = products.filter(function (p) { return p.categoryId === c.id; }).length;
      return '<label><input type="radio" name="category" value="' + c.id + '" data-single="' + c.isSingle + '"> ' + escapeHtml(c.name) + ' <span class="text-dim">(' + count + ")</span></label>";
    }).join("");

  const sets = [];
  products.forEach(function (product) {
    if (product.set && !sets.includes(product.set)) sets.push(product.set);
  });
  sets.sort();
  sets.forEach(function (setName) {
    const option = document.createElement("option");
    option.value = setName;
    option.textContent = setName;
    setSelect.appendChild(option);
  });
}

// ---------------- Gắn sự kiện ----------------
filters.addEventListener("input", updateList);
filters.addEventListener("change", updateList);
sortSelect.addEventListener("change", updateList);
resetButton.addEventListener("click", function () {
  filters.querySelectorAll("input[type=checkbox]").forEach(function (box) { box.checked = false; });
  keywordInput.value = "";
  setSelect.value = "";
  priceSelect.value = "";
  sortSelect.value = "";
  categoryBox.querySelector('input[value=""]').checked = true;
  updateList();
});

// Nút "Thêm vào giỏ" trên từng thẻ được xử lý chung trong js/cart.js

// Điện thoại: nút "Lọc & sắp xếp" mở / đóng phần lọc nâng cao
filterToggle.addEventListener("click", function () {
  const isOpen = filters.classList.toggle("is-open");
  filterToggle.setAttribute("aria-expanded", isOpen);
});

// ---------------- Khởi động trang ----------------
fillFilterOptions();
const params = new URLSearchParams(window.location.search);
if (params.get("q")) keywordInput.value = params.get("q"); // từ ô tìm kiếm ở header
if (params.get("sale") === "1") saleBox.checked = true; // từ banner Flash sale
// ?category=sealed (hàng nguyên hộp) hoặc ?category=single (thẻ lẻ)
const wantSingle = { sealed: "false", single: "true" }[params.get("category")];
if (wantSingle) {
  const radio = categoryBox.querySelector('input[data-single="' + wantSingle + '"]');
  if (radio) radio.checked = true;
}
updateList();
