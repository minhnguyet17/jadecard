// ======================================================================
// THẺ SẢN PHẨM DÙNG CHUNG (trang chủ + trang Sản phẩm + gợi ý ở giỏ hàng / chi tiết)
// Một hàm duy nhất tạo HTML cho thẻ sản phẩm, để các trang luôn giống nhau.
// Nút "Thêm vào giỏ" có thuộc tính data-add-id; js/cart.js lắng nghe
// sự kiện bấm của mọi nút này trên toàn trang.
// Mọi chữ lấy từ dữ liệu đều qua escapeHtml() (Admin sửa được tên / mô tả → phải chống XSS).
// ======================================================================

// Ngưỡng hiện nhãn khan hiếm "Chỉ còn N"
const LOW_STOCK = 3;

// Giá: đang giảm thì hiện giá mới, giá gốc gạch ngang và % giảm
function priceHtml(product, className) {
  if (!product.comparePrice) return `<p class="${className}">${formatVND(product.price)}</p>`;
  return (
    `<p class="${className} price--sale">${formatVND(product.price)} ` +
    `<s class="price__old">${formatVND(product.comparePrice)}</s> ` +
    `<span class="price__off">-${product.discountPercent}%</span></p>`
  );
}

// "★ 4,5 (12)" — chỉ hiện khi đã có đánh giá
function ratingHtml(product) {
  if (!product.ratingCount) return "";
  return (
    `<p class="product-card__rating" aria-label="Đánh giá ${product.ratingAvg} trên 5, ${product.ratingCount} lượt">` +
    `<span class="icon icon--fill" aria-hidden="true">star</span> ${String(product.ratingAvg).replace(".", ",")} ` +
    `<span class="text-dim">(${product.ratingCount})</span></p>`
  );
}

// headingTag: thẻ tiêu đề cho tên sản phẩm ("h3" ở trang chủ, "h2" ở trang Sản phẩm)
function createProductCard(product, headingTag) {
  const tag = headingTag || "h3";
  const isSingle = product.isSingle; // server đánh dấu theo loại danh mục, không theo tên
  const meta = isSingle
    ? (product.set || "").toUpperCase() + " · " + product.number + " · " + product.condition
    : "HÀNG NGUYÊN HỘP · CÒN " + product.stock;
  const detailUrl = "product-detail.html?id=" + product.id;
  let badge = "";
  if (product.stock <= 0) badge = `<span class="product-card__badge product-card__badge--out">HẾT HÀNG</span>`;
  else if (product.saleEndsAt) badge = `<span class="product-card__badge product-card__badge--sale"><span class="icon" aria-hidden="true">bolt</span> FLASH SALE</span>`;
  else if (product.comparePrice) badge = `<span class="product-card__badge product-card__badge--sale">-${product.discountPercent}%</span>`;
  else if (product.stock <= LOW_STOCK) badge = `<span class="product-card__badge">CHỈ CÒN ${product.stock}</span>`;
  const name = escapeHtml(product.name);

  return `
    <article class="product-card${isSingle ? "" : " product-card--sealed"}">
      <a href="${detailUrl}" class="product-card__media" tabindex="-1" aria-hidden="true">
        <img src="${escapeHtml(product.image)}" alt="" loading="lazy">
        ${badge}
      </a>
      <p class="product-card__meta">${escapeHtml(meta)}</p>
      <${tag} class="product-card__name"><a href="${detailUrl}">${name}</a></${tag}>
      ${ratingHtml(product)}
      ${priceHtml(product, "product-card__price")}
      <div class="product-card__actions">
        <button type="button" class="btn btn--primary product-card__add" data-add-id="${product.id}" aria-label="Thêm ${name} vào giỏ"${product.stock <= 0 ? " disabled" : ""}>
          <span class="icon" aria-hidden="true">add_shopping_cart</span><span class="product-card__add-label">${product.stock <= 0 ? "Hết hàng" : "Thêm vào giỏ"}</span>
        </button>
        <a href="${detailUrl}" class="product-card__detail" title="Xem chi tiết" aria-label="Xem chi tiết ${name}">
          <span class="icon" aria-hidden="true">visibility</span>
        </a>
      </div>
    </article>`;
}

// ---------- Sản phẩm đã xem (lưu trên trình duyệt, tối đa 8) ----------
const RECENT_KEY = "recentlyViewed";

function rememberViewed(productId) {
  try {
    const ids = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").filter(function (id) { return id !== productId; });
    ids.unshift(productId);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, 8)));
  } catch (error) {
    // Trình duyệt chặn localStorage (chế độ riêng tư): bỏ qua, không ảnh hưởng mua hàng
  }
}

function recentlyViewedProducts(excludeId) {
  let ids = [];
  try {
    ids = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch (error) {
    ids = [];
  }
  return ids
    .filter(function (id) { return id !== excludeId; })
    .map(findProductById)
    .filter(Boolean);
}

// Đếm ngược tới hạn flash sale: "2 ngày 03:15:09". Hết hạn → "Đã kết thúc"
function countdownText(isoEnd) {
  const ms = new Date(isoEnd).getTime() - Date.now();
  if (ms <= 0) return "Đã kết thúc";
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const pad = function (n) { return String(n).padStart(2, "0"); };
  const clock = pad(Math.floor((total % 86400) / 3600)) + ":" + pad(Math.floor((total % 3600) / 60)) + ":" + pad(total % 60);
  return (days ? days + " ngày " : "") + clock;
}

// Mọi phần tử có data-countdown="ISO" tự chạy đồng hồ mỗi giây
function startCountdowns(root) {
  const elements = (root || document).querySelectorAll("[data-countdown]");
  if (!elements.length) return;
  function tick() {
    elements.forEach(function (el) { el.textContent = countdownText(el.dataset.countdown); });
  }
  tick();
  setInterval(tick, 1000);
}
