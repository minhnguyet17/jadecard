// ======================================================================
// TRANG CHI TIẾT SẢN PHẨM (product-detail.html?id=...) — Buổi 3
// Đọc mã sản phẩm trên URL, tìm trong mảng `products` rồi hiển thị.
// ======================================================================

const detailContainer = document.getElementById("product-detail");
const breadcrumbName = document.getElementById("breadcrumb-name");

// Một ô thuộc tính (Set, Số thẻ, ...)
function attributeBox(label, value) {
  return `<div><dt>${label}</dt><dd>${escapeHtml(value === null || value === undefined ? "—" : value)}</dd></div>`;
}

// Hiển thị thông báo khi không tìm thấy sản phẩm
function renderNotFound() {
  document.title = "Không tìm thấy sản phẩm — JadeCard";
  breadcrumbName.textContent = "Không tìm thấy";
  detailContainer.innerHTML = `
    <div class="empty-state empty-state--stack detail__not-found">
      <span class="icon icon--5xl text-dim" aria-hidden="true">search_off</span>
      <h1 class="detail__not-found-title">Không tìm thấy sản phẩm</h1>
      <p class="text-muted">Mã sản phẩm trên đường dẫn không đúng hoặc sản phẩm không còn bán.</p>
      <a href="products.html" class="btn btn--primary btn--sm">Quay lại danh sách sản phẩm</a>
    </div>`;
}

// Thanh mua nhanh ở đáy màn hình: hiện khi nút "Thêm vào giỏ" chính đã bị cuộn khỏi màn hình
function createBuyBar(product) {
  const bar = document.createElement("div");
  bar.id = "buy-bar";
  bar.className = "buy-bar";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Mua nhanh " + product.name);
  bar.innerHTML = `
    <img class="buy-bar__thumb" src="${escapeHtml(product.image)}" alt="">
    <div class="buy-bar__text">
      <p class="buy-bar__name">${escapeHtml(product.name)}</p>
      <p class="buy-bar__price">${formatVND(product.price)} <span>· còn ${product.stock}</span></p>
    </div>
    <button type="button" class="btn btn--primary buy-bar__btn" data-add-id="${product.id}">
      <span class="icon" aria-hidden="true">add_shopping_cart</span> Thêm vào giỏ
    </button>`;
  document.body.appendChild(bar);

  const form = document.getElementById("add-form");
  if (!("IntersectionObserver" in window)) {
    return;
  }
  const observer = new IntersectionObserver(function (entries) {
    const formVisible = entries[0].isIntersecting;
    bar.classList.toggle("is-visible", !formVisible);
    document.body.classList.toggle("has-buy-bar", !formVisible);
  });
  observer.observe(form);
}

// Hiển thị thông tin sản phẩm
function renderProduct(product) {
  const isSingle = product.isSingle;
  document.title = product.name + " — JadeCard";
  breadcrumbName.textContent = product.name;

  // Thuộc tính: thẻ lẻ có 6 trường; hàng nguyên hộp có danh mục, set, ngôn ngữ
  const attributes = isSingle
    ? attributeBox("Set", product.set) +
      attributeBox("Số thẻ", product.number) +
      attributeBox("Độ hiếm", product.rarity) +
      attributeBox("Ngôn ngữ", product.language) +
      attributeBox("Biến thể", product.variant) +
      attributeBox("Tình trạng", product.condition)
    : attributeBox("Danh mục", product.category) +
      attributeBox("Set", product.set) +
      attributeBox("Ngôn ngữ", product.language);

  // Giá tham khảo quốc tế chỉ có ở thẻ lẻ
  const referencePrice = product.marketUsd !== null
    ? `<div class="price-box__ref">
         <p class="price-box__label">Giá tham khảo quốc tế</p>
         <p class="price-box__ref-value">${product.marketUsd.toLocaleString("vi-VN")} USD</p>
         <p class="price-box__note">TCGplayer (qua TCGdex). Chỉ mang tính tham khảo.</p>
       </div>`
    : "";

  const outOfStock = product.stock <= 0;

  detailContainer.innerHTML = `
    <div class="detail__media">
      <div class="detail__glow" aria-hidden="true"></div>
      <div class="detail__frame holo-border">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
      </div>
    </div>

    <div class="detail__info">
      <div class="tags">
        <span class="tag">${escapeHtml(product.category.toUpperCase())}</span>
        ${isSingle ? `<span class="tag tag--emerald">TÌNH TRẠNG: ${escapeHtml(product.condition)}</span>` : ""}
        <span class="tag tag--yellow">${outOfStock ? "HẾT HÀNG" : "CÒN " + product.stock}</span>
      </div>
      <h1 class="detail__title">${escapeHtml(product.name)}</h1>
      ${product.ratingCount ? `<a class="detail__rating" href="#product-reviews">${starsHtml(product.ratingAvg, product.ratingCount)}</a>` : ""}
      <p class="detail__desc">${escapeHtml(product.description)}</p>

      <div class="price-box">
        <div>
          <p class="price-box__label">Giá bán tại JadeCard</p>
          ${priceHtml(product, "price-box__value")}
          ${product.saleEndsAt ? `<p class="flash-timer"><span class="icon" aria-hidden="true">bolt</span> Flash sale kết thúc sau <strong data-countdown="${escapeHtml(product.saleEndsAt)}"></strong></p>` : ""}
        </div>
        ${referencePrice}
      </div>

      <dl class="attr-grid">${attributes}</dl>

      <form id="add-form" class="add-form">
        <label for="qty">Số lượng</label>
        <input id="qty" type="number" min="1" max="${product.stock}" value="1" ${outOfStock ? "disabled" : ""}>
        <button type="submit" class="btn btn--primary" ${outOfStock ? "disabled" : ""}>
          <span class="icon" aria-hidden="true">add_shopping_cart</span> ${outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
        </button>
      </form>
      <p id="qty-error" class="form-error hidden" role="alert"></p>

      <ul class="perks">
        <li><span class="icon" aria-hidden="true">videocam</span> Quay video khi đóng gói${isSingle ? ", bọc sleeve và toploader" : ""}.</li>
        <li><span class="icon" aria-hidden="true">local_shipping</span> <span id="shipping-perk">Giao hàng toàn quốc, hoặc nhận miễn phí tại cửa hàng.</span></li>
      </ul>

      <a href="products.html" class="link-arrow"><span class="icon" aria-hidden="true">arrow_back</span> Quay lại danh sách sản phẩm</a>
    </div>`;

  // Sự kiện "Thêm vào giỏ": kiểm tra số lượng nhập vào trước khi thêm
  document.getElementById("add-form").addEventListener("submit", function (event) {
    event.preventDefault();
    const qtyInput = document.getElementById("qty");
    const errorText = document.getElementById("qty-error");
    const quantity = Number(qtyInput.value);

    if (!Number.isInteger(quantity) || quantity < 1) {
      errorText.textContent = "Số lượng phải là số nguyên từ 1 trở lên.";
      errorText.classList.remove("hidden");
      return;
    }
    errorText.classList.add("hidden");

    const added = addToCart(product.id, quantity);
    if (added === 0) {
      showToast("Giỏ hàng đã có đủ số lượng tồn kho của sản phẩm này", true);
    } else if (added < quantity) {
      bumpCartBadge();
      showToast("Chỉ còn " + product.stock + " sản phẩm, đã thêm " + added + " vào giỏ", true);
    } else {
      bumpCartBadge();
      showToast("Đã thêm " + added + " × \"" + product.name + "\" vào giỏ", true);
    }
  });

  if (!outOfStock) {
    createBuyBar(product);
  }
  startCountdowns(detailContainer);
}

// Phí ship lấy từ server (một nguồn duy nhất với lúc đặt hàng)
async function renderShippingPerk() {
  try {
    const s = await apiGet("/api/checkout/shipping");
    document.getElementById("shipping-perk").textContent =
      "Giao hàng " + formatVND(s.regions.hcm.fee) + " nội thành TP.HCM, " + formatVND(s.regions.other.fee) +
      " tỉnh khác; miễn phí cho đơn từ " + formatVND(s.freeShipFrom) + ". Nhận tại cửa hàng miễn phí.";
  } catch (error) {
    // Không có server (mở file trực tiếp): giữ câu mặc định
  }
}

// ---------- Sản phẩm liên quan: cùng bộ thẻ trước, rồi cùng danh mục ----------
function renderRelated(product) {
  const box = document.getElementById("related-products");
  const others = products.filter(function (p) { return p.id !== product.id; });
  const sameSet = others.filter(function (p) { return product.setId && p.setId === product.setId; });
  const sameCategory = others.filter(function (p) { return p.categoryId === product.categoryId && !sameSet.includes(p); });
  const related = sameSet.concat(sameCategory).slice(0, 4);
  if (!related.length) return;
  box.innerHTML =
    '<div class="section-head"><div><p class="eyebrow">' + (sameSet.length ? "CÙNG BỘ " + escapeHtml((product.set || "").toUpperCase()) : "CÓ THỂ BẠN THÍCH") + "</p>" +
    '<h2 class="section-title">Sản phẩm liên quan</h2></div></div>' +
    '<div class="product-grid">' + related.map(function (p) { return createProductCard(p, "h3"); }).join("") + "</div>";
  box.hidden = false;
}

function renderRecent(product) {
  const box = document.getElementById("recent-products");
  const recent = recentlyViewedProducts(product.id).slice(0, 4);
  if (!recent.length) return;
  box.innerHTML =
    '<div class="section-head"><div><p class="eyebrow">LỊCH SỬ XEM</p><h2 class="section-title">Bạn đã xem</h2></div></div>' +
    '<div class="product-grid">' + recent.map(function (p) { return createProductCard(p, "h3"); }).join("") + "</div>";
  box.hidden = false;
}

// ---------- Đánh giá sản phẩm: chỉ khách đã nhận hàng mới viết được ----------
const REVIEW_STATE_TEXT = {
  guest: '<a href="login.html?next=' + encodeURIComponent(currentPageForNext()) + '">Đăng nhập</a> để đánh giá sau khi mua.',
  not_bought: "Bạn đánh giá được sau khi đã nhận hàng sản phẩm này (đơn Hoàn thành).",
  reviewed: "Cảm ơn bạn đã đánh giá sản phẩm này.",
};

async function renderReviews(product) {
  const box = document.getElementById("product-reviews");
  let data;
  try {
    data = await apiGet("/api/products/" + product.id + "/reviews");
  } catch (error) {
    box.innerHTML = '<h2 class="section-title">Đánh giá sản phẩm</h2>' + loadErrorHtml(error);
    return;
  }
  const breakdown = data.breakdown
    .map(function (row) {
      const width = data.count ? Math.round((row.count / data.count) * 100) : 0;
      return "<li><span>" + row.stars + ' ★</span><span class="review-bar"><span style="width:' + width + '%"></span></span><span class="text-dim">' + row.count + "</span></li>";
    })
    .join("");
  const form = data.myState === "can_review"
    ? '<form id="review-form" class="review-form panel" novalidate>' +
      '<fieldset class="star-input"><legend class="field__label">Bạn chấm mấy sao?</legend>' +
      [5, 4, 3, 2, 1].map(function (n) {
        return '<input type="radio" id="rv-star-' + n + '" name="stars" value="' + n + '"><label for="rv-star-' + n + '" title="' + n + ' sao">★</label>';
      }).join("") +
      "</fieldset>" +
      '<textarea name="comment" class="textarea" rows="3" maxlength="500" placeholder="Sản phẩm thế nào? Đóng gói, giao hàng ra sao? (không bắt buộc)"></textarea>' +
      '<p class="form-error" aria-live="polite"></p><button type="submit" class="btn btn--primary btn--sm">Gửi đánh giá</button></form>'
    : '<p class="review-note">' + REVIEW_STATE_TEXT[data.myState] + "</p>";

  box.innerHTML =
    '<h2 class="section-title">Đánh giá sản phẩm</h2>' +
    '<div class="reviews">' +
    '<div class="reviews__summary panel"><p class="reviews__avg">' + (data.count ? String(data.average).replace(".", ",") : "–") + "<span>/5</span></p>" +
    starsHtml(data.average, data.count) + '<ul class="reviews__breakdown">' + breakdown + "</ul></div>" +
    '<div class="reviews__main">' + form +
    (data.reviews.length
      ? '<ul class="reviews__list">' + data.reviews.map(function (r) {
          return '<li class="review"><p class="review__head"><strong>' + escapeHtml(r.author) + '</strong> <span class="review__stars" aria-label="' + r.stars + ' sao">' +
            "★".repeat(r.stars) + "☆".repeat(5 - r.stars) + '</span> <span class="text-dim">' + formatDateTime(r.createdAt) + "</span></p>" +
            (r.comment ? '<p class="review__text">' + escapeHtml(r.comment) + "</p>" : "") +
            '<p class="review__verified"><span class="icon" aria-hidden="true">verified</span> Đã mua hàng tại JadeCard</p></li>';
        }).join("") + "</ul>"
      : '<p class="empty-note">Chưa có đánh giá nào cho sản phẩm này.</p>') +
    "</div></div>";

  const reviewForm = document.getElementById("review-form");
  if (!reviewForm) return;
  reviewForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const stars = reviewForm.querySelector("input[name=stars]:checked");
    const errorBox = reviewForm.querySelector(".form-error");
    if (!stars) {
      errorBox.textContent = "Hãy chọn số sao.";
      return;
    }
    try {
      await apiPost("/api/products/" + product.id + "/reviews", { stars: Number(stars.value), comment: reviewForm.elements.comment.value });
      showToast("Cảm ơn bạn đã đánh giá!");
      renderReviews(product);
    } catch (error) {
      errorBox.textContent = error.message;
    }
  });
}

// ---------------- Khởi động trang ----------------
// Đọc id từ URL, ví dụ product-detail.html?id=3  ->  3
const params = new URLSearchParams(window.location.search);
const productId = Number(params.get("id"));
const product = findProductById(productId);

if (product) {
  renderProduct(product);
  rememberViewed(product.id);
  renderShippingPerk();
  renderRelated(product);
  renderRecent(product);
  renderReviews(product);
} else {
  renderNotFound();
}
