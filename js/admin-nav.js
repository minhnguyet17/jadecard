// ======================================================================
// THANH ĐIỀU HƯỚNG KHU QUẢN TRỊ — dùng chung cho mọi trang admin-*.html
// Trang nào có <nav data-admin-nav></nav> thì hiện các tab bên dưới, tô sáng tab đang mở.
// Đây chỉ là đường tắt cho tiện; quyền Admin luôn được kiểm tra ở server.
// ======================================================================
const ADMIN_PAGES = [
  { href: "admin.html", icon: "monitoring", label: "Tổng quan" },
  { href: "admin-products.html", icon: "inventory_2", label: "Sản phẩm" },
  { href: "admin-orders.html", icon: "local_shipping", label: "Đơn hàng" },
  { href: "admin-vouchers.html", icon: "sell", label: "Voucher" },
  { href: "admin-consignments.html", icon: "fact_check", label: "Ký gửi" },
  { href: "admin-users.html", icon: "group", label: "Người dùng" },
];

(function renderAdminNav() {
  const nav = document.querySelector("[data-admin-nav]");
  if (!nav) return;
  const current = window.location.pathname.split("/").pop() || "admin.html";
  nav.className = "admin-nav";
  nav.setAttribute("aria-label", "Khu quản trị");
  nav.innerHTML = ADMIN_PAGES.map(function (page) {
    const active = page.href === current;
    return (
      '<a class="admin-nav__link' + (active ? " is-active" : "") + '" href="' + page.href + '"' + (active ? ' aria-current="page"' : "") + ">" +
      '<span class="icon" aria-hidden="true">' + page.icon + "</span>" + page.label + "</a>"
    );
  }).join("");
})();
