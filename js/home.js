// ======================================================================
// TRANG CHỦ (index.html)
// 1. Tạo các lưới sản phẩm từ dữ liệu (data-product-ids="15,14,13,12")
// 2. Điền số tồn kho thật vào các chỗ có data-stock-of="id"
// 3. Hiện thanh mua nhanh ở đáy màn hình khi đã cuộn qua phần hero
// 4. Slider sự kiện / khuyến mãi (GET /api/promotions), Flash sale, Bán chạy, Đã xem
// ======================================================================

// 1. Lưới sản phẩm: đọc danh sách id, tìm sản phẩm, tạo thẻ bằng createProductCard()
document.querySelectorAll("[data-product-ids]").forEach(function (grid) {
  const ids = grid.dataset.productIds.split(",").map(Number);
  const list = ids.map(findProductById).filter(Boolean);
  grid.innerHTML = list.map(function (product) {
    return createProductCard(product, "h3");
  }).join("");
});

// 2. Tồn kho: lấy từ products.js để con số luôn khớp dữ liệu
document.querySelectorAll("[data-stock-of]").forEach(function (element) {
  const product = findProductById(Number(element.dataset.stockOf));
  if (product) {
    element.textContent = product.stock;
  }
});

// 3. Thanh mua nhanh: hiện khi các nút mua ở hero KHÔNG nằm trên màn hình
//    (đã cuộn qua, hoặc màn hình điện thoại thấp chưa thấy tới).
//    Nhờ vậy lúc nào trên màn hình cũng có một nút mua.
const heroBuyButton = document.querySelector("#hero-actions .btn");
const buyBar = document.getElementById("buy-bar");

if (heroBuyButton && buyBar && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(function (entries) {
    // Coi là "nhìn thấy" khi nút hiện gần trọn (từ 95%), tránh trường hợp nút mới ló một nửa
    const buttonVisible = entries[0].intersectionRatio >= 0.95;
    buyBar.classList.toggle("is-visible", !buttonVisible);
    document.body.classList.toggle("has-buy-bar", !buttonVisible);
  }, { threshold: [0, 0.95, 1] });
  observer.observe(heroBuyButton);
}

// 4a. Flash sale: sản phẩm đang giảm giá có hạn, đồng hồ đếm tới hạn sớm nhất
(function renderFlashSale() {
  const list = products.filter(function (p) { return p.saleEndsAt && p.stock > 0; });
  if (!list.length) return;
  list.sort(function (a, b) { return a.saleEndsAt.localeCompare(b.saleEndsAt); });
  document.getElementById("flash-grid").innerHTML = list.slice(0, 4).map(function (p) { return createProductCard(p, "h3"); }).join("");
  document.getElementById("flash-countdown").dataset.countdown = list[0].saleEndsAt;
  document.getElementById("flash-sale").hidden = false;
  startCountdowns(document.getElementById("flash-sale"));
})();

// 4b. Bán chạy: theo số lượng đã bán (đơn chưa hủy)
(function renderBestSellers() {
  const list = products.filter(function (p) { return p.soldCount > 0; }).sort(function (a, b) { return b.soldCount - a.soldCount; }).slice(0, 4);
  if (!list.length) return;
  document.getElementById("best-grid").innerHTML = list.map(function (p) { return createProductCard(p, "h3"); }).join("");
  document.getElementById("best-sellers").hidden = false;
})();

// 4c. Đã xem gần đây
(function renderRecent() {
  const list = recentlyViewedProducts().slice(0, 4);
  if (!list.length) return;
  document.getElementById("recent-grid").innerHTML = list.map(function (p) { return createProductCard(p, "h3"); }).join("");
  document.getElementById("recent-section").hidden = false;
})();

// 4d. Slider sự kiện / khuyến mãi: tự chuyển mỗi 6 giây, dừng khi rê chuột hoặc đang thao tác bàn phím,
//     không tự chuyển nếu người dùng bật "giảm chuyển động" trong hệ điều hành.
async function renderPromoSlider() {
  const box = document.getElementById("promo-slider");
  let promotions = [];
  try {
    promotions = (await apiGet("/api/promotions")).promotions;
  } catch (error) {
    return; // không có server: bỏ qua slider, trang vẫn dùng được
  }
  if (!promotions.length) return;

  box.innerHTML =
    '<div class="promo-slider__track">' +
    promotions.map(function (p, i) {
      return (
        '<article class="promo-slide" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + " / " + promotions.length + '"' + (i ? " hidden" : "") + ">" +
        '<div class="promo-slide__copy"><p class="eyebrow eyebrow--yellow">SỰ KIỆN · ĐẾN ' + formatDateTime(p.endsAt).split(" ").pop() + "</p>" +
        '<h2 class="promo-slide__title">' + escapeHtml(p.title) + "</h2>" +
        (p.subtitle ? '<p class="promo-slide__text">' + escapeHtml(p.subtitle) + "</p>" : "") +
        '<div class="promo-slide__actions"><a class="btn btn--primary btn--md" href="' + escapeHtml(p.link) + '">Xem ngay <span class="icon" aria-hidden="true">arrow_forward</span></a>' +
        (p.voucherCode ? '<button type="button" class="voucher-pill" data-copy="' + escapeHtml(p.voucherCode) + '" title="Bấm để chép mã"><span class="icon" aria-hidden="true">sell</span> ' + escapeHtml(p.voucherCode) + "</button>" : "") +
        "</div></div>" +
        '<img class="promo-slide__img" src="' + escapeHtml(p.image) + '" alt="" loading="lazy"></article>'
      );
    }).join("") +
    "</div>" +
    (promotions.length > 1
      ? '<div class="promo-slider__nav"><button type="button" class="promo-slider__arrow" data-step="-1" aria-label="Sự kiện trước"><span class="icon" aria-hidden="true">chevron_left</span></button>' +
        '<div class="promo-slider__dots">' + promotions.map(function (p, i) {
          return '<button type="button" class="promo-slider__dot' + (i ? "" : " is-active") + '" data-go="' + i + '" aria-label="Sự kiện ' + (i + 1) + '"></button>';
        }).join("") + "</div>" +
        '<button type="button" class="promo-slider__arrow" data-step="1" aria-label="Sự kiện sau"><span class="icon" aria-hidden="true">chevron_right</span></button></div>'
      : "");
  box.hidden = false;

  const slides = box.querySelectorAll(".promo-slide");
  const dots = box.querySelectorAll(".promo-slider__dot");
  let current = 0;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach(function (slide, i) { slide.hidden = i !== current; });
    dots.forEach(function (dot, i) { dot.classList.toggle("is-active", i === current); });
  }
  box.addEventListener("click", function (event) {
    const step = event.target.closest("[data-step]");
    const go = event.target.closest("[data-go]");
    const copy = event.target.closest("[data-copy]");
    if (step) show(current + Number(step.dataset.step));
    if (go) show(Number(go.dataset.go));
    if (copy) {
      navigator.clipboard && navigator.clipboard.writeText(copy.dataset.copy);
      showToast("Đã chép mã " + copy.dataset.copy + ". Dán vào ô voucher khi thanh toán.");
    }
  });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (slides.length > 1 && !reduceMotion) {
    let paused = false;
    box.addEventListener("mouseenter", function () { paused = true; });
    box.addEventListener("mouseleave", function () { paused = false; });
    box.addEventListener("focusin", function () { paused = true; });
    box.addEventListener("focusout", function () { paused = false; });
    setInterval(function () { if (!paused && !document.hidden) show(current + 1); }, 6000);
  }
}
renderPromoSlider();
