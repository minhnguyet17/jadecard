// ======================================================================
// QUẢN TRỊ DANH MỤC SẢN PHẨM — admin-products.html, chỉ Admin
// Ba tab: Sản phẩm (thêm / sửa / ẩn / xóa, tồn kho, giá khuyến mãi),
//         Danh mục (Thẻ lẻ, Hàng nguyên hộp...), Bộ thẻ (nhóm sản phẩm theo set).
// Mọi kiểm tra dữ liệu đều làm lại ở server (server/routes/admin-catalog.js).
// ======================================================================
const catalogState = { products: [], categories: [], sets: [], conditions: [], tab: "products", q: "", categoryId: "" };
const productDialog = document.getElementById("product-dialog");
const productForm = document.getElementById("product-form");

function optionList(items, valueKey, labelFn, selected, emptyLabel) {
  return (emptyLabel !== undefined ? '<option value="">' + emptyLabel + "</option>" : "") +
    items.map(function (item) {
      return '<option value="' + item[valueKey] + '"' + (String(item[valueKey]) === String(selected) ? " selected" : "") + ">" + escapeHtml(labelFn(item)) + "</option>";
    }).join("");
}

// ---------- Tab Sản phẩm ----------
function productRowHtml(p) {
  let price = p.comparePrice
    ? formatVND(p.price) + ' <s class="text-dim">' + formatVND(p.comparePrice) + '</s> <span class="tag tag--yellow">-' + p.discountPercent + "%</span>"
    : formatVND(p.price);
  if (p.saleEndsAt) price += '<p class="admin-table__meta">Flash sale đến ' + formatDateTime(p.saleEndsAt) + "</p>";
  else if (p.rawSaleEndsAt) price += '<p class="admin-table__meta">Flash sale đã kết thúc</p>';
  return (
    '<tr class="' + (p.active ? "" : "is-hidden") + '">' +
    '<td><img class="admin-table__thumb" src="' + escapeHtml(p.image) + '" alt="" loading="lazy"></td>' +
    '<td class="admin-table__name"><strong>' + escapeHtml(p.name) + '</strong><p class="admin-table__meta">#' + p.id + " · " + escapeHtml(p.category) +
    (p.set ? " · " + escapeHtml(p.set) : "") + (p.number ? " · " + escapeHtml(p.number) : "") + "</p></td>" +
    '<td class="admin-table__num">' + price + "</td>" +
    '<td class="admin-table__num' + (p.stock === 0 ? " text-danger" : "") + '">' + p.stock + "</td>" +
    '<td class="admin-table__num">' + p.sold + "</td>" +
    "<td>" + (p.active ? '<span class="status status--completed">Đang bán</span>' : '<span class="status status--cancelled">Đang ẩn</span>') + "</td>" +
    '<td class="admin-table__actions">' +
    '<button type="button" class="btn btn--soft btn--sm" data-edit="' + p.id + '">Sửa</button>' +
    '<button type="button" class="btn btn--soft btn--sm" data-toggle="' + p.id + '">' + (p.active ? "Ẩn" : "Hiện") + "</button>" +
    '<button type="button" class="btn btn--soft btn--sm btn--danger" data-delete="' + p.id + '"' +
    (p.sold > 0 ? ' disabled title="Đã có trong đơn hàng, chỉ ẩn được"' : "") + ">Xóa</button>" +
    "</td></tr>"
  );
}

function renderProducts() {
  const q = catalogState.q.toLowerCase();
  const list = catalogState.products.filter(function (p) {
    const matchText = !q || p.name.toLowerCase().includes(q) || String(p.set || "").toLowerCase().includes(q);
    const matchCategory = !catalogState.categoryId || String(p.categoryId) === catalogState.categoryId;
    return matchText && matchCategory;
  });
  document.getElementById("product-category-filter").innerHTML = optionList(catalogState.categories, "id", (c) => c.name, catalogState.categoryId, "Mọi danh mục");
  document.getElementById("product-rows").innerHTML = list.length
    ? list.map(productRowHtml).join("")
    : '<tr><td colspan="7" class="empty-note">Không có sản phẩm phù hợp.</td></tr>';
  document.getElementById("product-count").textContent = list.length + " / " + catalogState.products.length + " sản phẩm";
}

// Hiện / ẩn các ô chỉ dành cho thẻ lẻ theo danh mục đang chọn
function syncSingleFields() {
  const category = catalogState.categories.find((c) => String(c.id) === productForm.elements.categoryId.value);
  const isSingle = Boolean(category && category.kind === "single");
  productForm.querySelectorAll("[data-single-only]").forEach(function (el) {
    el.hidden = !isSingle;
  });
}

function openProductForm(product) {
  const p = product || { categoryId: catalogState.categories[0] && catalogState.categories[0].id, language: "Tiếng Anh", stock: 0 };
  productForm.reset();
  productForm.dataset.id = product ? product.id : "";
  document.getElementById("product-dialog-title").textContent = product ? "Sửa sản phẩm #" + product.id : "Thêm sản phẩm";
  productForm.elements.categoryId.innerHTML = optionList(catalogState.categories, "id", (c) => c.name, p.categoryId);
  productForm.elements.setId.innerHTML = optionList(catalogState.sets, "id", (s) => s.name + " (" + s.code + ")", (catalogState.sets.find((s) => s.code === p.setId) || {}).id, "— Không thuộc bộ nào —");
  productForm.elements.condition.innerHTML = optionList(catalogState.conditions.map((c) => ({ c })), "c", (x) => x.c, p.condition || "NM");
  ["name", "stock", "description", "language", "cardId", "number", "rarity", "variant", "marketUsd", "image"].forEach(function (key) {
    productForm.elements[key].value = p[key] === null || p[key] === undefined ? "" : p[key];
  });
  // Giá lưu trong CSDL (flash sale hết hạn thì giá hiển thị đã về giá gốc, form phải sửa giá gốc thật)
  productForm.elements.price.value = product ? product.rawPrice : "";
  productForm.elements.comparePrice.value = product && product.rawComparePrice ? product.rawComparePrice : "";
  productForm.elements.saleEndsAt.value = product && product.rawSaleEndsAt
    ? new Date(new Date(product.rawSaleEndsAt).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16) // ISO → giờ VN
    : "";
  document.getElementById("product-image-preview").src = p.image || "";
  document.getElementById("product-form-error").textContent = "";
  syncSingleFields();
  productDialog.showModal();
}

productForm.elements.categoryId.addEventListener("change", syncSingleFields);

productForm.elements.images.addEventListener("change", function () {
  const file = productForm.elements.images.files[0];
  if (file) document.getElementById("product-image-preview").src = URL.createObjectURL(file);
});

productForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const id = productForm.dataset.id;
  const data = new FormData(productForm);
  if (!productForm.elements.images.files.length) data.delete("images");
  const errorBox = document.getElementById("product-form-error");
  const button = productForm.querySelector("[type=submit]");
  button.disabled = true;
  errorBox.textContent = "";
  try {
    if (id) await apiRequest("PUT", "/api/admin/products/" + id, data);
    else await apiRequest("POST", "/api/admin/products", data);
    productDialog.close();
    showToast(id ? "Đã lưu sản phẩm." : "Đã thêm sản phẩm.");
    loadCatalog();
  } catch (error) {
    errorBox.textContent = error.message;
    if (error.field && productForm.elements[error.field] && productForm.elements[error.field].focus) productForm.elements[error.field].focus();
  } finally {
    button.disabled = false;
  }
});

document.getElementById("product-cancel").addEventListener("click", () => productDialog.close());
document.getElementById("product-add").addEventListener("click", () => openProductForm(null));
document.getElementById("product-search").addEventListener("input", function (event) {
  catalogState.q = event.target.value.trim();
  renderProducts();
});
document.getElementById("product-category-filter").addEventListener("change", function (event) {
  catalogState.categoryId = event.target.value;
  renderProducts();
});

document.getElementById("product-rows").addEventListener("click", async function (event) {
  const button = event.target.closest("button");
  if (!button) return;
  const find = (id) => catalogState.products.find((p) => String(p.id) === id);
  try {
    if (button.dataset.edit) return openProductForm(find(button.dataset.edit));
    if (button.dataset.toggle) {
      const p = find(button.dataset.toggle);
      await apiPost("/api/admin/products/" + p.id + "/visibility", { active: !p.active });
      showToast(p.active ? "Đã ẩn sản phẩm." : "Sản phẩm đã hiện lại.");
    }
    if (button.dataset.delete) {
      const p = find(button.dataset.delete);
      if (!window.confirm('Xóa hẳn "' + p.name + '"? Không hoàn tác được.')) return;
      await apiDelete("/api/admin/products/" + p.id);
      showToast("Đã xóa sản phẩm.");
    }
    loadCatalog();
  } catch (error) {
    showToast(error.message);
  }
});

// ---------- Tab Danh mục và Bộ thẻ: một form nhỏ dùng cho cả thêm và sửa ----------
function renderCategories() {
  document.getElementById("category-rows").innerHTML = catalogState.categories.map(function (c) {
    return (
      "<tr><td><strong>" + escapeHtml(c.name) + '</strong><p class="admin-table__meta">' + escapeHtml(c.description) + "</p></td>" +
      "<td>" + (c.kind === "single" ? "Thẻ lẻ (có số thẻ, tình trạng)" : "Hàng nguyên hộp / khác") + "</td>" +
      '<td class="admin-table__num">' + c.sort_order + '</td><td class="admin-table__num">' + c.product_count + "</td>" +
      '<td class="admin-table__actions"><button type="button" class="btn btn--soft btn--sm" data-edit-category="' + c.id + '">Sửa</button>' +
      '<button type="button" class="btn btn--soft btn--sm btn--danger" data-delete-category="' + c.id + '"' + (c.product_count ? " disabled" : "") + ">Xóa</button></td></tr>"
    );
  }).join("");
}

function renderSets() {
  document.getElementById("set-rows").innerHTML = catalogState.sets.map(function (s) {
    return (
      "<tr><td><strong>" + escapeHtml(s.name) + '</strong></td><td class="mono">' + escapeHtml(s.code) + "</td>" +
      '<td class="admin-table__num">' + s.product_count + "</td>" +
      '<td class="admin-table__actions"><button type="button" class="btn btn--soft btn--sm" data-edit-set="' + s.id + '">Sửa</button>' +
      '<button type="button" class="btn btn--soft btn--sm btn--danger" data-delete-set="' + s.id + '"' + (s.product_count ? " disabled" : "") + ">Xóa</button></td></tr>"
    );
  }).join("");
}

function setupMiniForm(formId, url, fields) {
  const form = document.getElementById(formId);
  const errorBox = form.querySelector(".form-error");
  const submitLabel = form.querySelector("[type=submit]");
  const cancel = form.querySelector("[data-cancel]");

  function reset() {
    form.reset();
    form.dataset.id = "";
    submitLabel.textContent = "Thêm";
    cancel.hidden = true;
    errorBox.textContent = "";
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const body = {};
    fields.forEach((key) => (body[key] = form.elements[key].value));
    try {
      if (form.dataset.id) await apiPut(url + "/" + form.dataset.id, body);
      else await apiPost(url, body);
      showToast(form.dataset.id ? "Đã lưu." : "Đã thêm.");
      reset();
      loadCatalog();
    } catch (error) {
      errorBox.textContent = error.message;
    }
  });
  cancel.addEventListener("click", reset);

  return function edit(row) {
    fields.forEach((key) => (form.elements[key].value = row[key === "sortOrder" ? "sort_order" : key]));
    form.dataset.id = row.id;
    submitLabel.textContent = "Lưu";
    cancel.hidden = false;
    form.elements[fields[0]].focus();
  };
}

const editCategory = setupMiniForm("category-form", "/api/admin/categories", ["name", "kind", "description", "sortOrder"]);
const editSet = setupMiniForm("set-form", "/api/admin/sets", ["code", "name"]);

document.getElementById("catalog-tabs-panels").addEventListener("click", async function (event) {
  const button = event.target.closest("button");
  if (!button) return;
  const d = button.dataset;
  try {
    if (d.editCategory) editCategory(catalogState.categories.find((c) => String(c.id) === d.editCategory));
    if (d.editSet) editSet(catalogState.sets.find((s) => String(s.id) === d.editSet));
    if (d.deleteCategory && window.confirm("Xóa danh mục này?")) {
      await apiDelete("/api/admin/categories/" + d.deleteCategory);
      loadCatalog();
    }
    if (d.deleteSet && window.confirm("Xóa bộ thẻ này?")) {
      await apiDelete("/api/admin/sets/" + d.deleteSet);
      loadCatalog();
    }
  } catch (error) {
    showToast(error.message);
  }
});

// ---------- Chuyển tab ----------
document.getElementById("catalog-tabs").addEventListener("click", function (event) {
  const tab = event.target.closest("[data-tab]");
  if (!tab) return;
  catalogState.tab = tab.dataset.tab;
  document.querySelectorAll("#catalog-tabs [data-tab]").forEach(function (el) {
    el.classList.toggle("is-active", el.dataset.tab === catalogState.tab);
    el.setAttribute("aria-selected", el.dataset.tab === catalogState.tab);
  });
  document.querySelectorAll("[data-tab-panel]").forEach(function (panel) {
    panel.hidden = panel.dataset.tabPanel !== catalogState.tab;
  });
});

async function loadCatalog() {
  try {
    const data = await apiGet("/api/admin/products");
    Object.assign(catalogState, { products: data.products, categories: data.categories, sets: data.sets, conditions: data.conditions });
    renderProducts();
    renderCategories();
    renderSets();
  } catch (error) {
    document.getElementById("product-rows").innerHTML = '<tr><td colspan="7">' + loadErrorHtml(error) + "</td></tr>";
  }
}

requireStaffPage(["admin"]).then(function (ok) {
  if (ok) loadCatalog();
});
