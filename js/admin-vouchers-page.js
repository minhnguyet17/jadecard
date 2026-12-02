// ======================================================================
// QUẢN TRỊ VOUCHER & BANNER KHUYẾN MÃI — admin-vouchers.html, chỉ Admin
// Server kiểm tra lại mọi dữ liệu (server/routes/admin-promo.js).
// Ô thời gian dùng giờ Việt Nam (datetime-local), server đổi sang UTC để lưu.
// ======================================================================
const promoState = { vouchers: [], banners: [], now: "" };
const voucherDialog = document.getElementById("voucher-dialog");
const voucherForm = document.getElementById("voucher-form");
const bannerDialog = document.getElementById("banner-dialog");
const bannerForm = document.getElementById("banner-form");

// ISO (UTC) → "2026-12-10T20:00" (giờ VN) cho ô datetime-local
function toVnInput(iso) {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

function periodHtml(startsAt, endsAt) {
  const now = promoState.now;
  let state = '<span class="status status--completed">Đang hiệu lực</span>';
  if (now < startsAt) state = '<span class="status status--pending">Chưa bắt đầu</span>';
  else if (now >= endsAt) state = '<span class="status status--cancelled">Đã hết hạn</span>';
  return '<span class="admin-table__meta">' + formatDateTime(startsAt) + " →<br>" + formatDateTime(endsAt) + "</span><br>" + state;
}

// ---------- Voucher ----------
function voucherRowHtml(v) {
  const conditions = [];
  if (v.minOrder) conditions.push("Đơn từ " + formatVND(v.minOrder));
  conditions.push(v.audience === "new" ? "Chỉ khách mới" : "Mọi khách");
  conditions.push(v.perUserLimit + " lượt / khách");
  return (
    '<tr class="' + (v.active ? "" : "is-hidden") + '">' +
    '<td class="admin-table__name"><strong class="mono">' + escapeHtml(v.code) + '</strong><p class="admin-table__meta">' + escapeHtml(v.description) + "</p></td>" +
    "<td>" + escapeHtml(v.label) + "</td>" +
    '<td class="admin-table__meta">' + conditions.join("<br>") + "</td>" +
    "<td>" + periodHtml(v.startsAt, v.endsAt) + "</td>" +
    '<td class="admin-table__num">' + v.used + (v.usageLimit ? " / " + v.usageLimit : "") + "</td>" +
    "<td>" + (v.active ? '<span class="status status--completed">Bật</span>' : '<span class="status status--cancelled">Tắt</span>') + "</td>" +
    '<td class="admin-table__actions">' +
    '<button type="button" class="btn btn--soft btn--sm" data-edit-voucher="' + v.id + '">Sửa</button>' +
    '<button type="button" class="btn btn--soft btn--sm" data-toggle-voucher="' + v.id + '">' + (v.active ? "Tắt" : "Bật") + "</button>" +
    '<button type="button" class="btn btn--soft btn--sm btn--danger" data-delete-voucher="' + v.id + '"' + (v.used ? ' disabled title="Đã có đơn dùng mã này"' : "") + ">Xóa</button>" +
    "</td></tr>"
  );
}

function syncVoucherType() {
  voucherForm.querySelector("[data-percent-only]").hidden = voucherForm.elements.type.value !== "percent";
}
voucherForm.elements.type.addEventListener("change", syncVoucherType);

function openVoucherForm(v) {
  voucherForm.reset();
  voucherForm.dataset.id = v ? v.id : "";
  document.getElementById("voucher-dialog-title").textContent = v ? "Sửa voucher " + v.code : "Tạo voucher";
  const now = new Date().toISOString();
  const data = v || { type: "percent", audience: "all", minOrder: 0, perUserLimit: 1, startsAt: now, endsAt: new Date(Date.now() + 30 * 86400000).toISOString() };
  ["code", "type", "audience", "value", "maxDiscount", "minOrder", "usageLimit", "perUserLimit", "description"].forEach(function (key) {
    voucherForm.elements[key].value = data[key] === null || data[key] === undefined ? "" : data[key];
  });
  voucherForm.elements.startsAt.value = toVnInput(data.startsAt);
  voucherForm.elements.endsAt.value = toVnInput(data.endsAt);
  voucherForm.querySelector(".form-error").textContent = "";
  syncVoucherType();
  voucherDialog.showModal();
}

// ---------- Banner ----------
function bannerRowHtml(b) {
  return (
    '<tr class="' + (b.active ? "" : "is-hidden") + '">' +
    '<td><img class="admin-table__thumb" src="' + escapeHtml(b.image) + '" alt="" loading="lazy"></td>' +
    '<td class="admin-table__name"><strong>' + escapeHtml(b.title) + '</strong><p class="admin-table__meta">' + escapeHtml(b.subtitle) +
    (b.voucherCode ? ' · mã <span class="mono">' + escapeHtml(b.voucherCode) + "</span>" : "") + "</p></td>" +
    '<td class="mono admin-table__meta">' + escapeHtml(b.link) + "</td>" +
    "<td>" + periodHtml(b.startsAt, b.endsAt) + "</td>" +
    '<td class="admin-table__num">' + b.sortOrder + "</td>" +
    "<td>" + (b.active ? '<span class="status status--completed">Bật</span>' : '<span class="status status--cancelled">Tắt</span>') + "</td>" +
    '<td class="admin-table__actions"><button type="button" class="btn btn--soft btn--sm" data-edit-banner="' + b.id + '">Sửa</button>' +
    '<button type="button" class="btn btn--soft btn--sm" data-toggle-banner="' + b.id + '">' + (b.active ? "Tắt" : "Bật") + "</button>" +
    '<button type="button" class="btn btn--soft btn--sm btn--danger" data-delete-banner="' + b.id + '">Xóa</button></td></tr>'
  );
}

function bannerBody(b, overrides) {
  return Object.assign({
    title: b.title, subtitle: b.subtitle, image: b.image, link: b.link, voucherCode: b.voucherCode || "",
    sortOrder: b.sortOrder, startsAt: b.startsAt, endsAt: b.endsAt, active: b.active,
  }, overrides || {});
}

function openBannerForm(b) {
  bannerForm.reset();
  bannerForm.dataset.id = b ? b.id : "";
  document.getElementById("banner-dialog-title").textContent = b ? "Sửa banner" : "Thêm banner";
  const data = b || { link: "products.html", sortOrder: 0, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 14 * 86400000).toISOString() };
  ["title", "subtitle", "image", "link", "voucherCode", "sortOrder"].forEach(function (key) {
    bannerForm.elements[key].value = data[key] === null || data[key] === undefined ? "" : data[key];
  });
  bannerForm.elements.startsAt.value = toVnInput(data.startsAt);
  bannerForm.elements.endsAt.value = toVnInput(data.endsAt);
  bannerForm.querySelector(".form-error").textContent = "";
  bannerDialog.showModal();
}

// ---------- Gửi form (dùng chung cho voucher và banner) ----------
function setupDialogForm(form, dialog, url, readBody, after) {
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const errorBox = form.querySelector(".form-error");
    errorBox.textContent = "";
    try {
      const body = readBody();
      if (form.dataset.id) await apiPut(url + "/" + form.dataset.id, body);
      else await apiPost(url, body);
      dialog.close();
      showToast("Đã lưu.");
      after();
    } catch (error) {
      errorBox.textContent = error.message;
      if (error.field && form.elements[error.field] && form.elements[error.field].focus) form.elements[error.field].focus();
    }
  });
  form.querySelector("[data-close]").addEventListener("click", function () { dialog.close(); });
}

function formValues(form, keys) {
  const body = {};
  keys.forEach(function (key) { body[key] = form.elements[key].value; });
  return body;
}

setupDialogForm(voucherForm, voucherDialog, "/api/admin/vouchers", function () {
  return formValues(voucherForm, ["code", "type", "audience", "value", "maxDiscount", "minOrder", "usageLimit", "perUserLimit", "description", "startsAt", "endsAt"]);
}, loadPromo);

setupDialogForm(bannerForm, bannerDialog, "/api/admin/promotions", function () {
  const current = promoState.banners.find(function (b) { return String(b.id) === bannerForm.dataset.id; });
  const body = formValues(bannerForm, ["title", "subtitle", "image", "link", "voucherCode", "sortOrder", "startsAt", "endsAt"]);
  body.active = current ? current.active : true;
  return body;
}, loadPromo);

document.getElementById("voucher-add").addEventListener("click", function () { openVoucherForm(null); });
document.getElementById("banner-add").addEventListener("click", function () { openBannerForm(null); });

document.querySelector("[data-staff-area]").addEventListener("click", async function (event) {
  const button = event.target.closest("button");
  if (!button) return;
  const d = button.dataset;
  const voucher = function (id) { return promoState.vouchers.find(function (v) { return String(v.id) === id; }); };
  const banner = function (id) { return promoState.banners.find(function (b) { return String(b.id) === id; }); };
  try {
    if (d.editVoucher) return openVoucherForm(voucher(d.editVoucher));
    if (d.editBanner) return openBannerForm(banner(d.editBanner));
    if (d.toggleVoucher) await apiPost("/api/admin/vouchers/" + d.toggleVoucher + "/active", { active: !voucher(d.toggleVoucher).active });
    else if (d.deleteVoucher) {
      if (!window.confirm("Xóa voucher này?")) return;
      await apiDelete("/api/admin/vouchers/" + d.deleteVoucher);
    } else if (d.toggleBanner) {
      const b = banner(d.toggleBanner);
      await apiPut("/api/admin/promotions/" + b.id, bannerBody(b, { active: !b.active }));
    } else if (d.deleteBanner) {
      if (!window.confirm("Xóa banner này?")) return;
      await apiDelete("/api/admin/promotions/" + d.deleteBanner);
    } else return;
    showToast("Đã cập nhật.");
    loadPromo();
  } catch (error) {
    showToast(error.message);
  }
});

// ---------- Tab ----------
document.getElementById("promo-tabs").addEventListener("click", function (event) {
  const tab = event.target.closest("[data-tab]");
  if (!tab) return;
  document.querySelectorAll("#promo-tabs [data-tab]").forEach(function (el) {
    el.classList.toggle("is-active", el === tab);
    el.setAttribute("aria-selected", el === tab);
  });
  document.querySelectorAll("[data-tab-panel]").forEach(function (panel) {
    panel.hidden = panel.dataset.tabPanel !== tab.dataset.tab;
  });
});

async function loadPromo() {
  try {
    const [v, b] = await Promise.all([apiGet("/api/admin/vouchers"), apiGet("/api/admin/promotions")]);
    promoState.vouchers = v.vouchers;
    promoState.banners = b.promotions;
    promoState.now = v.now;
    document.getElementById("voucher-rows").innerHTML = v.vouchers.length
      ? v.vouchers.map(voucherRowHtml).join("")
      : '<tr><td colspan="7" class="empty-note">Chưa có voucher.</td></tr>';
    document.getElementById("voucher-count").textContent = v.vouchers.length + " voucher";
    document.getElementById("banner-rows").innerHTML = b.promotions.length
      ? b.promotions.map(bannerRowHtml).join("")
      : '<tr><td colspan="7" class="empty-note">Chưa có banner.</td></tr>';
  } catch (error) {
    document.getElementById("voucher-rows").innerHTML = '<tr><td colspan="7">' + loadErrorHtml(error) + "</td></tr>";
  }
}

requireStaffPage(["admin"]).then(function (ok) {
  if (ok) loadPromo();
});
