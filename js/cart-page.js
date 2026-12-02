// ======================================================================
// TRANG GIỎ HÀNG (cart.html)
//   Buổi 3: hiển thị các dòng trong giỏ, tăng/giảm/xóa, thành tiền (localStorage).
//   Giai đoạn 4 (F05, F47): giỏ có thể chứa tin ký gửi; form đặt hàng gửi đơn lên server.
//   12/2026: phí ship theo khu vực, voucher, gợi ý mua kèm, thanh toán VNPay.
// Số tiền hiển thị khi đã đăng nhập do SERVER tính (POST /api/checkout/quote) — cùng một hàm
// với lúc đặt hàng, nên khách thấy đúng số sẽ phải trả. Chưa đăng nhập thì chỉ ước tính.
// Cần: js/cart.js, js/api.js, js/auth-forms.js, js/product-card.js
// ======================================================================

const cartItems = document.getElementById("cart-items");
const cartEmpty = document.getElementById("cart-empty");
const cartContent = document.getElementById("cart-content");
const summaryQty = document.getElementById("summary-qty");
const summarySubtotal = document.getElementById("summary-subtotal");
const summaryShipping = document.getElementById("summary-shipping");
const summaryTotal = document.getElementById("summary-total");
const voucherInput = document.getElementById("voucher-input");
const voucherError = document.getElementById("voucher-error");

const VOUCHER_KEY = "voucherCode"; // mã đang áp dụng, giữ trong phiên làm việc
let shipping = null; // bảng phí ship từ server: { regions: { hcm: { fee } ... }, freeShipFrom }
let loggedInUser = null;

// HTML cho một dòng sản phẩm của shop
function createCartRow(item) {
  const product = findProductById(item.id);
  const lineTotal = product.price * item.quantity;
  const meta = product.isSingle
    ? product.set + " · " + product.number + " · " + product.condition
    : product.category;
  const name = escapeHtml(product.name);

  return `
    <li class="cart-row">
      <a href="product-detail.html?id=${product.id}" class="cart-row__thumb">
        <img src="${escapeHtml(product.image)}" alt="${name}">
      </a>
      <div class="cart-row__info">
        <a href="product-detail.html?id=${product.id}" class="cart-row__name">${name}</a>
        <p class="cart-row__meta">${escapeHtml(meta)}</p>
        <p class="cart-row__unit">Đơn giá: ${formatVND(product.price)}${product.comparePrice ? ` <s class="price__old">${formatVND(product.comparePrice)}</s>` : ""}</p>
        <div class="qty">
          <button type="button" class="qty__btn" data-action="decrease" data-id="${product.id}" aria-label="Giảm số lượng ${name}" ${item.quantity <= 1 ? "disabled" : ""}>−</button>
          <span class="qty__value" aria-label="Số lượng">${item.quantity}</span>
          <button type="button" class="qty__btn" data-action="increase" data-id="${product.id}" aria-label="Tăng số lượng ${name}" ${item.quantity >= product.stock ? "disabled" : ""}>+</button>
          <span class="qty__stock">Còn ${product.stock}</span>
        </div>
      </div>
      <div class="cart-row__side">
        <p class="cart-row__total">${formatVND(lineTotal)}</p>
        <button type="button" class="cart-row__remove" data-action="remove" data-id="${product.id}"><span class="icon" aria-hidden="true">delete</span> Xóa</button>
      </div>
    </li>`;
}

// HTML cho một dòng tin ký gửi (F47): số lượng luôn là 1, không có nút tăng/giảm
function createListingRow(item) {
  const url = "listing.html?id=" + item.listingId;
  return `
    <li class="cart-row">
      <a href="${url}" class="cart-row__thumb">
        <img src="${escapeHtml(cardImageSrc(item.image))}" alt="${escapeHtml(item.name)}">
      </a>
      <div class="cart-row__info">
        <a href="${url}" class="cart-row__name">${escapeHtml(item.name)}</a>
        <p class="cart-row__meta"><span class="tag tag--emerald">Ký gửi · ${escapeHtml(item.code)}</span></p>
        <p class="cart-row__unit">Số lượng: 1 (mỗi tin ký gửi là một lá thẻ). Giá được kiểm tra lại khi đặt hàng. Voucher không áp dụng cho thẻ ký gửi.</p>
      </div>
      <div class="cart-row__side">
        <p class="cart-row__total">${formatVND(item.price)}</p>
        <button type="button" class="cart-row__remove" data-action="remove-listing" data-id="${item.listingId}"><span class="icon" aria-hidden="true">delete</span> Xóa</button>
      </div>
    </li>`;
}

// Ảnh TCGdex cần thêm đuôi chất lượng; ảnh trong dự án dùng nguyên
function cardImageSrc(image) {
  return /^https:\/\/assets\.tcgdex\.net\//.test(image) ? image + "/low.webp" : image;
}

function getDelivery() {
  return document.querySelector('input[name="delivery"]:checked').value;
}

function getShipRegion() {
  return document.getElementById("ship-region").value;
}

// Giỏ hàng → dạng server cần
function cartItemsForServer() {
  return loadCart().map(function (item) {
    return item.listingId ? { type: "listing", id: item.listingId } : { type: "product", id: item.id, quantity: item.quantity };
  });
}

// ---------- Tóm tắt tiền ----------
function showSummary(s) {
  summarySubtotal.textContent = formatVND(s.subtotal);
  const discountLine = document.getElementById("discount-line");
  discountLine.hidden = !s.discount;
  document.getElementById("summary-discount").textContent = "−" + formatVND(s.discount || 0);
  document.getElementById("discount-code").textContent = s.voucherCode ? "(" + s.voucherCode + ")" : "";
  summaryShipping.textContent = s.shippingFee === null ? "Tính khi đặt hàng" : s.shippingFee === 0 ? "Miễn phí" : formatVND(s.shippingFee);
  summaryTotal.textContent = formatVND(s.total);
}

// Ước tính khi chưa đăng nhập (chưa gọi được API tính tiền): chưa có voucher
function estimateSummary() {
  const subtotal = getCartTotal();
  let fee = 0;
  if (getDelivery() === "ship") fee = shipping ? (subtotal >= shipping.freeShipFrom ? 0 : shipping.regions[getShipRegion()].fee) : null;
  showSummary({ subtotal: subtotal, discount: 0, shippingFee: fee, total: subtotal + (fee || 0) });
}

let quoteTimer = null;
let quoteSeq = 0;
function refreshSummary() {
  clearTimeout(quoteTimer);
  if (!loggedInUser) return estimateSummary();
  estimateSummary(); // hiện ngay số tạm, số chính xác về sau ~0,2 giây
  quoteTimer = setTimeout(requestQuote, 200);
}

async function requestQuote() {
  const seq = ++quoteSeq; // chỉ dùng kết quả của lần hỏi mới nhất
  const code = sessionStorage.getItem(VOUCHER_KEY) || "";
  const body = { items: cartItemsForServer(), delivery: getDelivery(), shipRegion: getShipRegion(), voucherCode: code };
  if (!body.items.length) return;
  try {
    const q = await apiPost("/api/checkout/quote", body);
    if (seq !== quoteSeq) return;
    showSummary({ subtotal: q.subtotal, discount: q.discount, voucherCode: q.voucher && q.voucher.code, shippingFee: q.shippingFee, total: q.total });
    renderVoucherState(q.voucher);
    const left = q.freeShipFrom - (q.subtotal - q.discount);
    document.getElementById("free-ship-hint").textContent = getDelivery() === "ship" && left > 0
      ? "Mua thêm " + formatVND(left) + " để được miễn phí giao hàng."
      : getDelivery() === "ship" ? "Đơn của bạn được miễn phí giao hàng." : "";
  } catch (error) {
    if (seq !== quoteSeq) return;
    if (error.field === "voucherCode") {
      // Mã không còn dùng được (hết hạn, đơn chưa đủ...): báo lý do, bỏ mã, tính lại
      voucherError.textContent = error.message;
      sessionStorage.removeItem(VOUCHER_KEY);
      renderVoucherState(null);
      requestQuote();
    } else if (error.code === "LISTING_UNAVAILABLE") {
      removeListingFromCart(error.data.listingId);
      showToast(error.message);
    } else {
      document.getElementById("summary-note").textContent = error.message;
    }
  }
}

// ---------- Voucher ----------
function renderVoucherState(voucher) {
  const applied = document.getElementById("voucher-applied");
  document.getElementById("voucher-entry").hidden = Boolean(voucher);
  applied.hidden = !voucher;
  if (voucher) {
    voucherError.textContent = "";
    applied.innerHTML =
      '<span class="voucher-pill voucher-pill--on"><span class="icon" aria-hidden="true">sell</span> ' + escapeHtml(voucher.code) + "</span> " +
      '<span class="voucher-box__label">' + escapeHtml(voucher.label) + "</span>" +
      '<button type="button" class="voucher-box__remove" data-remove-voucher aria-label="Bỏ mã giảm giá"><span class="icon" aria-hidden="true">close</span></button>';
  }
}

function applyVoucher(code) {
  const clean = String(code || "").trim().toUpperCase();
  voucherError.textContent = "";
  if (!clean) {
    voucherError.textContent = "Vui lòng nhập mã giảm giá.";
    return;
  }
  if (!loggedInUser) {
    voucherError.textContent = "Đăng nhập để dùng mã giảm giá.";
    return;
  }
  sessionStorage.setItem(VOUCHER_KEY, clean);
  voucherInput.value = "";
  refreshSummary();
}

document.getElementById("voucher-apply").addEventListener("click", function () {
  applyVoucher(voucherInput.value);
});
voucherInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    event.preventDefault(); // không gửi form đặt hàng
    applyVoucher(voucherInput.value);
  }
});
document.querySelector(".voucher-box").addEventListener("click", function (event) {
  if (event.target.closest("[data-remove-voucher]")) {
    sessionStorage.removeItem(VOUCHER_KEY);
    renderVoucherState(null);
    refreshSummary();
  }
  const suggest = event.target.closest("[data-use-voucher]");
  if (suggest) applyVoucher(suggest.dataset.useVoucher);
});

// Mã đang có cho mọi người: hiện sẵn để khách bấm chọn
async function renderVoucherSuggestions() {
  try {
    const list = (await apiGet("/api/vouchers/public")).vouchers.filter(function (v) { return v.audience === "all" || loggedInUser; });
    if (!list.length) return;
    document.getElementById("voucher-suggest").innerHTML =
      '<p class="summary__hint">Mã đang có:</p>' +
      list.slice(0, 4).map(function (v) {
        return '<button type="button" class="voucher-chip" data-use-voucher="' + escapeHtml(v.code) + '" title="' + escapeHtml(v.description) + '">' +
          '<strong class="mono">' + escapeHtml(v.code) + "</strong> " + escapeHtml(v.label) + (v.minOrder ? " · đơn từ " + formatVND(v.minOrder) : "") + "</button>";
      }).join("");
  } catch (error) {
    // không có server: bỏ qua gợi ý
  }
}

// ---------- Gợi ý mua kèm ----------
// Ưu tiên pack / box cùng bộ với thẻ trong giỏ (mua thẻ lẻ → thử vận may với pack cùng bộ),
// sau đó là hàng nguyên hộp rẻ nhất. Bỏ sản phẩm đã có trong giỏ, hết hàng.
function renderUpsell() {
  const cart = loadCart();
  const inCart = cart.filter(function (i) { return !i.listingId; }).map(function (i) { return i.id; });
  const cartSets = cart
    .map(function (i) { return i.listingId ? null : (findProductById(i.id) || {}).setId; })
    .filter(Boolean);
  const candidates = products.filter(function (p) { return !inCart.includes(p.id) && p.stock > 0 && !p.isSingle; });
  candidates.sort(function (a, b) {
    const aSame = cartSets.includes(a.setId) ? 0 : 1;
    const bSame = cartSets.includes(b.setId) ? 0 : 1;
    return aSame - bSame || a.price - b.price;
  });
  const picks = candidates.slice(0, 3);
  document.getElementById("upsell").hidden = !picks.length;
  document.getElementById("upsell-grid").innerHTML = picks.map(function (p) { return createProductCard(p, "h3"); }).join("");
}

// ---------- Vẽ lại toàn bộ giỏ hàng (gọi sau mỗi thao tác) ----------
function renderCart() {
  const cart = loadCart();
  const isEmpty = cart.length === 0;
  cartEmpty.classList.toggle("hidden", !isEmpty);
  cartContent.classList.toggle("hidden", isEmpty);
  if (isEmpty) return;

  cartItems.innerHTML = cart
    .map(function (item) {
      return item.listingId ? createListingRow(item) : createCartRow(item);
    })
    .join("");
  summaryQty.textContent = getCartCount();
  const ship = getDelivery() === "ship";
  document.getElementById("address-field").classList.toggle("hidden", !ship);
  document.getElementById("region-field").hidden = !ship;
  if (shipping) {
    document.getElementById("ship-price").textContent = formatVND(shipping.regions[getShipRegion()].fee);
    if (!loggedInUser) document.getElementById("free-ship-hint").textContent = "Miễn phí giao hàng cho đơn từ " + formatVND(shipping.freeShipFrom) + ".";
  }
  renderUpsell();
  refreshSummary();
}

// Một sự kiện chung cho các nút trong danh sách (tăng / giảm / xóa)
cartItems.addEventListener("click", function (event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  if (button.dataset.action === "remove-listing") {
    removeListingFromCart(id);
    showToast("Đã xóa thẻ ký gửi khỏi giỏ");
    renderCart();
    return;
  }
  const item = loadCart().find(function (line) { return !line.listingId && line.id === id; });
  if (!item) return;

  if (button.dataset.action === "increase") {
    setCartQuantity(id, item.quantity + 1);
  } else if (button.dataset.action === "decrease") {
    setCartQuantity(id, item.quantity - 1);
  } else if (button.dataset.action === "remove") {
    removeFromCart(id);
    showToast("Đã xóa sản phẩm khỏi giỏ");
  }
  renderCart();
});

// Đổi cách nhận hàng / khu vực thì tính lại tổng tiền
document.querySelectorAll('input[name="delivery"]').forEach(function (radio) {
  radio.addEventListener("change", renderCart);
});
document.getElementById("ship-region").addEventListener("change", renderCart);

// Giỏ hàng thay đổi ở tab khác thì vẽ lại
window.addEventListener("storage", function (event) {
  if (event.key === CART_KEY) renderCart();
});

// Giỏ thay đổi ngay trên trang này (ví dụ bấm "Thêm" ở mục mua kèm) thì vẽ lại
document.addEventListener("cartchange", renderCart);

// ======================================================================
// ĐẶT HÀNG (F05) — phải đăng nhập
// ======================================================================
const checkoutForm = document.getElementById("checkout-form");

// Mã ngẫu nhiên cho lần đặt hàng này: bấm "Đặt hàng" 2 lần (hoặc mạng chậm gửi lại)
// thì server nhận ra cùng một mã và không tạo đơn thứ hai.
function getCheckoutKey() {
  let key = sessionStorage.getItem("checkoutKey");
  if (!key) {
    key = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("checkoutKey", key);
  }
  return key;
}

// Điền sẵn SĐT, địa chỉ, khu vực đã lưu ở trang Tài khoản
async function prefillFromAccount() {
  try {
    const a = (await apiGet("/api/account")).account;
    const phone = document.getElementById("phone");
    const address = document.getElementById("address");
    if (!phone.value && a.phone) phone.value = a.phone;
    if (!address.value && a.address) address.value = a.address;
    if (a.shipRegion) document.getElementById("ship-region").value = a.shipRegion;
  } catch (error) {
    // chưa có thông tin: khách tự nhập
  }
}

checkoutForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearFormErrors(checkoutForm);

  const delivery = getDelivery();
  const values = {
    recipientName: document.getElementById("recipientName").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    address: document.getElementById("address").value.trim(),
    delivery: delivery,
    shipRegion: delivery === "ship" ? getShipRegion() : "",
    payment: checkoutForm.querySelector('input[name="payment"]:checked').value,
    voucherCode: sessionStorage.getItem(VOUCHER_KEY) || "",
  };

  let ok = true;
  if (values.recipientName.length < 2) {
    setFieldError("recipientName", "Vui lòng nhập họ tên người nhận.");
    ok = false;
  }
  if (!/^(0|\+84)\d{9}$/.test(values.phone.replace(/[\s.]/g, ""))) {
    setFieldError("phone", "Số điện thoại gồm 10 số, bắt đầu bằng 0.");
    ok = false;
  }
  if (delivery === "ship" && values.address.length < 10) {
    setFieldError("address", "Vui lòng nhập địa chỉ giao hàng đầy đủ.");
    ok = false;
  }
  if (!ok) return;

  values.clientKey = getCheckoutKey();
  values.items = cartItemsForServer();

  const button = document.getElementById("order-button");
  setBusy(button, true, "Đang đặt hàng…");
  let order;
  try {
    order = (await apiPost("/api/orders", values)).order;
  } catch (error) {
    setBusy(button, false);
    if (error.code === "LISTING_UNAVAILABLE") {
      removeListingFromCart(error.data.listingId); // tin đã có người mua: bỏ khỏi giỏ
      renderCart();
    }
    if (error.field === "voucherCode") {
      voucherError.textContent = error.message;
      sessionStorage.removeItem(VOUCHER_KEY);
      renderVoucherState(null);
      refreshSummary();
    }
    showServerError(error);
    return;
  }

  // Đơn đã tạo: xóa giỏ, mã đặt hàng, voucher
  saveCart([]);
  sessionStorage.removeItem("checkoutKey");
  sessionStorage.removeItem(VOUCHER_KEY);

  if (order.payment === "vnpay") {
    // Chuyển sang trang thanh toán VNPay. Lỗi (chưa cấu hình...) → về trang đơn, khách thanh toán lại sau.
    setBusy(button, true, "Đang chuyển sang VNPay…");
    try {
      const pay = await apiPost("/api/payments/vnpay/create", { orderId: order.id });
      window.location.href = pay.payUrl;
      return;
    } catch (error) {
      window.location.href = "orders.html?placed=" + encodeURIComponent(order.code) + "&payError=" + encodeURIComponent(error.message);
      return;
    }
  }
  window.location.href = "orders.html?placed=" + encodeURIComponent(order.code);
});

// ---------- Khởi động ----------
(async function start() {
  try {
    shipping = await apiGet("/api/checkout/shipping");
  } catch (error) {
    shipping = null; // không có server: chỉ hiện tạm tính
  }
  loggedInUser = await getCurrentUser();
  document.getElementById("checkout-fields").classList.toggle("hidden", !loggedInUser);
  document.getElementById("order-button").classList.toggle("hidden", !loggedInUser);
  document.getElementById("login-to-order").classList.toggle("hidden", Boolean(loggedInUser));
  if (loggedInUser) await prefillFromAccount();
  renderVoucherSuggestions();
  renderCart();
})();
renderCart();
