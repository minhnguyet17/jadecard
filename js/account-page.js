// ======================================================================
// TÀI KHOẢN CỦA TÔI — account.html (phải đăng nhập)
//   - Thông tin cá nhân: email, tên hiển thị (chỉ xem); SĐT, địa chỉ, khu vực giao (sửa được,
//     giỏ hàng tự điền sẵn khi đặt hàng)
//   - Đổi mật khẩu (cần mật khẩu hiện tại; thiết bị khác bị đăng xuất)
//   - Số liệu mua hàng, sản phẩm đã mua (đánh giá được khi đã nhận hàng), sản phẩm đã xem
// ======================================================================
const infoForm = document.getElementById("info-form");
const passwordForm = document.getElementById("password-form");

function fieldError(form, name, message) {
  const box = form.querySelector('[data-error-for="' + name + '"]');
  if (box) box.textContent = message || "";
}

function clearErrors(form) {
  form.querySelectorAll("[data-error-for]").forEach(function (box) { box.textContent = ""; });
}

function renderAccount(data) {
  const a = data.account;
  document.getElementById("account-email").textContent = a.email;
  document.getElementById("account-name").textContent = a.displayName;
  document.getElementById("account-since").textContent = formatDateTime(a.createdAt).split(" ").pop();
  document.getElementById("profile-link").href = "profile.html?u=" + encodeURIComponent(a.displayName);
  infoForm.elements.phone.value = a.phone;
  infoForm.elements.address.value = a.address;
  infoForm.elements.shipRegion.innerHTML =
    '<option value="">Chưa chọn</option>' +
    Object.keys(data.regions).map(function (key) {
      return '<option value="' + key + '"' + (a.shipRegion === key ? " selected" : "") + ">" + escapeHtml(data.regions[key].label) + "</option>";
    }).join("");

  document.getElementById("stat-orders").textContent = data.stats.orders;
  document.getElementById("stat-open").textContent = data.stats.open;
  document.getElementById("stat-spent").textContent = formatVND(data.stats.spent);

  const bought = document.getElementById("bought-list");
  bought.innerHTML = data.bought.length
    ? data.bought.map(function (b) {
        const action = !b.received
          ? '<span class="tag">Đang xử lý</span>'
          : b.reviewed
            ? '<span class="tag tag--emerald">Đã đánh giá</span>'
            : '<a class="btn btn--soft btn--sm" href="product-detail.html?id=' + b.productId + '#product-reviews">Đánh giá</a>';
        return (
          '<li class="bought-item"><img src="' + escapeHtml(b.image) + '" alt="" loading="lazy">' +
          '<div class="bought-item__info"><a href="product-detail.html?id=' + b.productId + '">' + escapeHtml(b.name) + "</a>" +
          '<p class="text-dim">Đã mua ' + b.quantity + " · lần cuối " + formatDateTime(b.lastAt).split(" ").pop() + "</p></div>" + action + "</li>"
        );
      }).join("")
    : '<li class="empty-note">Bạn chưa mua sản phẩm nào của shop. <a href="products.html">Mua sắm ngay</a></li>';

  const recent = recentlyViewedProducts().slice(0, 4);
  document.getElementById("recent-box").hidden = !recent.length;
  document.getElementById("recent-grid").innerHTML = recent.map(function (p) { return createProductCard(p, "h3"); }).join("");
}

async function loadAccount() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.replace("login.html?next=account.html");
    return;
  }
  try {
    renderAccount(await apiGet("/api/account"));
  } catch (error) {
    document.getElementById("account-area").innerHTML = loadErrorHtml(error);
  }
}

infoForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(infoForm);
  const phone = infoForm.elements.phone.value.trim();
  if (phone && !/^(0|\+84)\d{9}$/.test(phone.replace(/[\s.]/g, ""))) {
    fieldError(infoForm, "phone", "Số điện thoại gồm 10 số, bắt đầu bằng 0.");
    return;
  }
  try {
    await apiPut("/api/account", { phone: phone, address: infoForm.elements.address.value.trim(), shipRegion: infoForm.elements.shipRegion.value });
    showToast("Đã lưu thông tin nhận hàng.");
  } catch (error) {
    if (error.field) fieldError(infoForm, error.field, error.message);
    else showToast(error.message);
  }
});

passwordForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  clearErrors(passwordForm);
  const current = passwordForm.elements.currentPassword.value;
  const next = passwordForm.elements.newPassword.value;
  if (next !== passwordForm.elements.confirmPassword.value) {
    fieldError(passwordForm, "confirmPassword", "Mật khẩu nhập lại không khớp.");
    return;
  }
  try {
    await apiPost("/api/account/password", { currentPassword: current, newPassword: next });
    passwordForm.reset();
    showToast("Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.");
  } catch (error) {
    if (error.field) fieldError(passwordForm, error.field, error.message);
    else showToast(error.message);
  }
});

loadAccount();
