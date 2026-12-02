// ======================================================================
// QUẢN TRỊ NGƯỜI DÙNG — admin-users.html, chỉ Admin
// Tìm theo tên / email, lọc theo vai trò, đổi vai trò, khóa / mở khóa tài khoản.
// Server chặn Admin tự đổi vai trò / tự khóa chính mình (server/routes/admin-users.js).
// ======================================================================
const usersBox = document.getElementById("user-rows");
const userFilter = { q: "", role: "" };
let roleLabels = {};

function userRowHtml(u) {
  const roleSelect = u.isMe
    ? escapeHtml(u.roleLabel) + ' <span class="text-dim">(bạn)</span>'
    : '<select class="select select--sm" data-role="' + u.id + '" aria-label="Vai trò của ' + escapeHtml(u.displayName) + '">' +
      Object.keys(roleLabels).map((key) => '<option value="' + key + '"' + (key === u.role ? " selected" : "") + ">" + escapeHtml(roleLabels[key]) + "</option>").join("") +
      "</select>";
  return (
    '<tr class="' + (u.banned ? "is-hidden" : "") + '">' +
    '<td><a href="profile.html?u=' + encodeURIComponent(u.displayName) + '"><strong>' + escapeHtml(u.displayName) + "</strong></a>" +
    '<p class="admin-table__meta">' + escapeHtml(u.email) + (u.emailVerified ? "" : " · chưa xác thực email") + "</p></td>" +
    "<td>" + roleSelect + "</td>" +
    '<td class="admin-table__num">' + u.orderCount + '</td><td class="admin-table__num">' + formatVND(u.spent) + "</td>" +
    '<td class="admin-table__num">' + u.postCount + "</td>" +
    "<td>" + formatDateTime(u.createdAt) + "</td>" +
    "<td>" + (u.banned ? '<span class="status status--cancelled">Đã khóa</span>' : '<span class="status status--completed">Hoạt động</span>') + "</td>" +
    '<td class="admin-table__actions">' +
    (u.isMe ? "" : '<button type="button" class="btn btn--soft btn--sm' + (u.banned ? "" : " btn--danger") + '" data-ban="' + u.id + '" data-banned="' + u.banned + '">' + (u.banned ? "Mở khóa" : "Khóa") + "</button>") +
    "</td></tr>"
  );
}

async function loadUsers() {
  try {
    const params = new URLSearchParams();
    if (userFilter.q) params.set("q", userFilter.q);
    if (userFilter.role) params.set("role", userFilter.role);
    const data = await apiGet("/api/admin/users?" + params);
    roleLabels = data.roles;
    usersBox.innerHTML = data.users.length ? data.users.map(userRowHtml).join("") : '<tr><td colspan="8" class="empty-note">Không có tài khoản phù hợp.</td></tr>';
    document.getElementById("user-count").textContent = data.users.length + " tài khoản";
  } catch (error) {
    usersBox.innerHTML = '<tr><td colspan="8">' + loadErrorHtml(error) + "</td></tr>";
  }
}

let searchTimer = null;
document.getElementById("user-search").addEventListener("input", function (event) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(function () {
    userFilter.q = event.target.value.trim();
    loadUsers();
  }, 250); // chờ người dùng gõ xong mới hỏi server
});

document.getElementById("user-role-filter").addEventListener("change", function (event) {
  userFilter.role = event.target.value;
  loadUsers();
});

usersBox.addEventListener("change", async function (event) {
  const select = event.target.closest("[data-role]");
  if (!select) return;
  try {
    await apiPost("/api/admin/users/" + select.dataset.role, { role: select.value });
    showToast("Đã đổi vai trò.");
  } catch (error) {
    showToast(error.message);
  }
  loadUsers();
});

usersBox.addEventListener("click", async function (event) {
  const button = event.target.closest("[data-ban]");
  if (!button) return;
  const ban = button.dataset.banned !== "true";
  if (ban && !window.confirm("Khóa tài khoản này? Người đó bị đăng xuất ngay trên mọi thiết bị.")) return;
  try {
    await apiPost("/api/admin/users/" + button.dataset.ban, { banned: ban });
    showToast(ban ? "Đã khóa tài khoản." : "Đã mở khóa.");
    loadUsers();
  } catch (error) {
    showToast(error.message);
  }
});

requireStaffPage(["admin"]).then(function (ok) {
  if (ok) loadUsers();
});
