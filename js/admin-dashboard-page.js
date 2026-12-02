// ======================================================================
// DASHBOARD QUẢN TRỊ — admin.html, chỉ Admin
// Số liệu lấy từ GET /api/admin/dashboard?days=7|14|30.
// Biểu đồ vẽ bằng SVG thuần (không cần thư viện): một màu duy nhất cho mọi cột,
// rê chuột / bấm Tab vào cột để xem tooltip, có bảng số liệu bên dưới cho ai không xem được biểu đồ.
// ======================================================================
const dashBox = document.getElementById("dashboard");
let dashDays = 14;

// 12500000 → "12,5 tr"; 850000 → "850k"
function formatCompactVND(amount) {
  if (amount >= 1e9) return (amount / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tỷ";
  if (amount >= 1e6) return (amount / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + " tr";
  if (amount >= 1e3) return Math.round(amount / 1e3) + "k";
  return String(amount);
}

function shortDay(isoDay) {
  const parts = isoDay.split("-");
  return parts[2] + "/" + parts[1];
}

function kpiTile(label, value, note) {
  return (
    '<div class="kpi"><p class="kpi__label">' + label + '</p><p class="kpi__value">' + value + "</p>" +
    (note ? '<p class="kpi__note">' + note + "</p>" : "") + "</div>"
  );
}

// Mốc trục tung "tròn": 0, 1/4, 1/2, 3/4, max (max làm tròn lên)
function niceMax(value) {
  if (value <= 0) return 1000000;
  const power = Math.pow(10, Math.floor(Math.log10(value)));
  const steps = [1, 2, 2.5, 5, 10];
  for (const step of steps) if (step * power >= value) return step * power;
  return 10 * power;
}

// Biểu đồ cột doanh thu theo ngày (SVG)
function revenueChartHtml(rows) {
  // Vẽ đúng bằng độ rộng thật của khung để chữ trên trục luôn 11px, không bị phóng to / thu nhỏ
  const width = Math.max(300, Math.round(dashBox.clientWidth) - 34);
  const height = width < 500 ? 200 : 240;
  const pad = { top: 16, right: 8, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max.apply(null, rows.map((r) => r.total)));
  const band = plotW / rows.length;
  const barW = Math.min(24, band - 2); // cột tối đa 24px, chừa khe giữa các cột
  const y = (value) => pad.top + plotH - (value / max) * plotH;

  let svg = '<svg class="chart" viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Doanh thu theo ngày, ' + rows.length + ' ngày gần nhất">';
  // Lưới ngang mảnh + nhãn trục tung
  for (let i = 0; i <= 4; i++) {
    const value = (max / 4) * i;
    const lineY = y(value);
    svg += '<line class="chart__grid" x1="' + pad.left + '" x2="' + (width - pad.right) + '" y1="' + lineY + '" y2="' + lineY + '"/>';
    svg += '<text class="chart__tick" x="' + (pad.left - 8) + '" y="' + (lineY + 4) + '" text-anchor="end">' + (value ? formatCompactVND(value) : "0") + "</text>";
  }
  // Nhãn ngày: thưa bớt khi nhiều ngày để không chồng chữ
  const labelEvery = Math.max(1, Math.ceil(rows.length / Math.floor(plotW / 44))); // mỗi nhãn ngày cần ~44px
  rows.forEach(function (row, i) {
    const cx = pad.left + band * i + band / 2;
    const top = y(row.total);
    const h = pad.top + plotH - top;
    if (row.total > 0) {
      // Cột bo 4px ở đầu, vuông ở chân
      const r = Math.min(4, h, barW / 2);
      const x0 = cx - barW / 2;
      const x1 = cx + barW / 2;
      const base = pad.top + plotH;
      svg += '<path class="chart__bar" d="M' + x0 + "," + base + " V" + (top + r) + " Q" + x0 + "," + top + " " + (x0 + r) + "," + top +
        " H" + (x1 - r) + " Q" + x1 + "," + top + " " + x1 + "," + (top + r) + " V" + base + ' Z"/>';
    }
    // Nhãn cách đều; ngày cuối chỉ thêm khi không quá sát nhãn trước đó
    const lastLabeled = Math.floor((rows.length - 1) / labelEvery) * labelEvery;
    if (i % labelEvery === 0 || (i === rows.length - 1 && i - lastLabeled >= Math.ceil(labelEvery / 2) + 1)) {
      svg += '<text class="chart__tick" x="' + cx + '" y="' + (height - 8) + '" text-anchor="middle">' + shortDay(row.day) + "</text>";
    }
    // Vùng nhận chuột / bàn phím rộng hết cột (dễ trỏ trúng hơn cột thật)
    svg += '<rect class="chart__hit" x="' + (pad.left + band * i) + '" y="' + pad.top + '" width="' + band + '" height="' + plotH + '" tabindex="0"' +
      ' data-tip="' + shortDay(row.day) + " · " + formatVND(row.total) + " · " + row.orders + ' đơn"' +
      ' aria-label="' + shortDay(row.day) + ": " + formatVND(row.total) + ", " + row.orders + ' đơn hoàn thành"/>';
  });
  svg += "</svg>";
  return '<div class="chart-wrap">' + svg + '<div class="chart-tip" hidden></div></div>';
}

// Thanh ngang đơn giản (bán chạy, trạng thái đơn): độ dài theo giá trị, chữ màu thường
function barListHtml(items, valueText) {
  const max = Math.max.apply(null, items.map((item) => item.value).concat([1]));
  return (
    '<ul class="bar-list">' +
    items
      .map(function (item) {
        return (
          '<li class="bar-list__row"><span class="bar-list__label">' + item.label + "</span>" +
          '<span class="bar-list__track">' + (item.value > 0 ? '<span class="bar-list__fill" style="width:' + Math.max(1, (item.value / max) * 100) + '%"></span>' : "") + "</span>" +
          '<span class="bar-list__value">' + valueText(item) + "</span></li>"
        );
      })
      .join("") +
    "</ul>"
  );
}

function renderDashboard(data) {
  const k = data.kpi;
  const revenueInRange = data.revenueByDay.reduce((sum, row) => sum + row.total, 0);
  const statusItems = Object.keys(data.statusLabels).map(function (key) {
    return { label: '<span class="status status--' + key + '">' + escapeHtml(data.statusLabels[key]) + "</span>", value: data.statusCounts[key] || 0 };
  });

  dashBox.innerHTML =
    '<section class="kpi-grid" aria-label="Chỉ số chính">' +
    kpiTile("Tổng doanh thu", formatVND(k.revenue), k.completedOrders + " đơn hoàn thành") +
    kpiTile("Số đơn hàng", k.orderCount.toLocaleString("vi-VN"), k.pendingOrders + " đơn chờ xác nhận") +
    kpiTile("Đơn chờ giao", k.awaitingDelivery.toLocaleString("vi-VN"), "đang giữ " + formatVND(k.pipelineRevenue)) +
    kpiTile("Khách hàng", k.customers.toLocaleString("vi-VN"), k.buyers + " người đã đặt hàng") +
    "</section>" +

    '<section class="panel dash-card dash-card--wide">' +
    '<div class="dash-card__head"><div><h2 class="dash-card__title">Doanh thu theo ngày</h2>' +
    '<p class="dash-card__sub">Đơn hoàn thành, ' + data.days + " ngày gần nhất: <strong>" + formatVND(revenueInRange) + "</strong></p></div>" +
    '<div class="chips" id="dash-range">' + [7, 14, 30].map(function (d) {
      return '<button type="button" class="chip' + (d === data.days ? " is-active" : "") + '" data-days="' + d + '">' + d + " ngày</button>";
    }).join("") + "</div></div>" +
    revenueChartHtml(data.revenueByDay) +
    '<details class="dash-table"><summary>Xem bảng số liệu</summary><table><thead><tr><th>Ngày</th><th>Doanh thu</th><th>Số đơn</th></tr></thead><tbody>' +
    data.revenueByDay.map((r) => "<tr><td>" + shortDay(r.day) + "</td><td>" + formatVND(r.total) + "</td><td>" + r.orders + "</td></tr>").join("") +
    "</tbody></table></details></section>" +

    '<section class="panel dash-card"><h2 class="dash-card__title">Đơn theo trạng thái</h2>' +
    barListHtml(statusItems, (item) => item.value + " đơn") + "</section>" +

    '<section class="panel dash-card"><h2 class="dash-card__title">Bán chạy nhất</h2>' +
    (data.bestSellers.length
      ? barListHtml(
          data.bestSellers.map((b) => ({ label: escapeHtml(b.name) + (b.kind === "listing" ? ' <span class="tag tag--emerald">Ký gửi</span>' : ""), value: b.quantity, revenue: b.revenue })),
          (item) => item.value + " · " + formatCompactVND(item.revenue)
        )
      : '<p class="empty-note">Chưa có đơn nào.</p>') +
    "</section>" +

    '<section class="panel dash-card"><h2 class="dash-card__title">Sản phẩm chờ giao</h2>' +
    (data.awaiting.length
      ? '<ul class="dash-list">' + data.awaiting.map((a) =>
          '<li><span class="mono">' + escapeHtml(a.orderCode) + "</span> " + escapeHtml(a.name) + " × " + a.quantity +
          ' <span class="dash-list__meta">' + escapeHtml(a.statusLabel) + "</span></li>").join("") + "</ul>"
      : '<p class="empty-note">Không có đơn nào đang chờ giao.</p>') +
    '<a class="link-arrow" href="admin-orders.html">Quản lý đơn hàng</a></section>' +

    '<section class="panel dash-card"><h2 class="dash-card__title">Hàng nguyên hộp sắp hết</h2>' +
    (data.lowStock.length
      ? '<ul class="dash-list">' + data.lowStock.map((p) =>
          "<li>" + escapeHtml(p.name) + ' <span class="dash-list__meta">' + (p.stock === 0 ? "Hết hàng" : "Còn " + p.stock) + "</span></li>").join("") + "</ul>"
      : '<p class="empty-note">Mọi sản phẩm còn trên 5.</p>') +
    '<a class="link-arrow" href="admin-products.html">Cập nhật tồn kho</a></section>';
}

async function loadDashboard() {
  try {
    lastDashboard = await apiGet("/api/admin/dashboard?days=" + dashDays);
    renderDashboard(lastDashboard);
  } catch (error) {
    dashBox.innerHTML = loadErrorHtml(error);
  }
}

// Đổi khoảng thời gian
dashBox.addEventListener("click", function (event) {
  const chip = event.target.closest("[data-days]");
  if (!chip) return;
  dashDays = Number(chip.dataset.days);
  loadDashboard();
});

// Tooltip của biểu đồ: hiện khi rê chuột hoặc Tab vào một cột
function showChartTip(target) {
  const wrap = target.closest(".chart-wrap");
  const tip = wrap.querySelector(".chart-tip");
  const box = target.getBoundingClientRect();
  const wrapBox = wrap.getBoundingClientRect();
  tip.textContent = target.dataset.tip;
  tip.hidden = false;
  const left = Math.min(Math.max(box.left - wrapBox.left + box.width / 2, 70), wrapBox.width - 70);
  tip.style.left = left + "px";
  wrap.querySelectorAll(".chart__hit.is-hover").forEach((el) => el.classList.remove("is-hover"));
  target.classList.add("is-hover");
}

function hideChartTip(target) {
  const wrap = target.closest(".chart-wrap");
  if (!wrap) return;
  wrap.querySelector(".chart-tip").hidden = true;
  target.classList.remove("is-hover");
}

dashBox.addEventListener("mouseover", (e) => e.target.matches(".chart__hit") && showChartTip(e.target));
dashBox.addEventListener("mouseout", (e) => e.target.matches(".chart__hit") && hideChartTip(e.target));
dashBox.addEventListener("focusin", (e) => e.target.matches(".chart__hit") && showChartTip(e.target));
dashBox.addEventListener("focusout", (e) => e.target.matches(".chart__hit") && hideChartTip(e.target));

let lastDashboard = null;
let resizeTimer = null;
window.addEventListener("resize", function () {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () {
    if (lastDashboard) renderDashboard(lastDashboard);
  }, 200);
});

requireStaffPage(["admin"]).then(function (ok) {
  if (ok) loadDashboard();
});
