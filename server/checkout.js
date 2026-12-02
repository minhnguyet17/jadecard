// ======================================================================
// TÍNH TIỀN ĐƠN HÀNG — một nơi duy nhất, dùng cho cả "xem trước" (giỏ hàng) và "đặt hàng"
//   tiền hàng (subtotal) = Σ giá × số lượng          (giá lấy từ CSDL, không tin trình duyệt)
//   giảm giá (discount)  = theo voucher, chỉ trên tiền sản phẩm của shop (server/vouchers.js)
//   phí ship             = theo khu vực; miễn phí khi tiền hàng sau giảm từ FREE_SHIP_FROM
//   tổng (total)         = subtotal − discount + phí ship
// ======================================================================
const { ApiError } = require("./errors");
const { findProduct, getStock } = require("./products");
const { evaluateVoucher } = require("./vouchers");
const c = require("./consign");

// Phí giao hàng (giả định của đồ án): nội thành TP.HCM rẻ hơn tỉnh khác; đơn lớn được miễn phí.
const SHIPPING = {
  regions: {
    hcm: { label: "TP. Hồ Chí Minh", fee: 20000 },
    other: { label: "Tỉnh / thành khác", fee: 35000 },
  },
  freeShipFrom: 1000000,
};

function shippingFeeFor(delivery, region, goodsAfterDiscount) {
  if (delivery !== "ship") return 0;
  if (goodsAfterDiscount >= SHIPPING.freeShipFrom) return 0;
  return SHIPPING.regions[region].fee;
}

// Đọc giỏ hàng gửi lên → các dòng đơn với giá thật. Lỗi (hết hàng, tin đã bán...) → ném ApiError.
function buildLines(inputItems, user) {
  const items = Array.isArray(inputItems) ? inputItems : [];
  if (!items.length || items.length > 50) throw new ApiError(400, "Giỏ hàng đang trống.");
  const lines = [];
  const seenListings = new Set();
  const seenProducts = new Set();

  for (const item of items) {
    if (item.type === "listing") {
      // Tin ký gửi: số lượng luôn là 1, giá lấy từ server
      const row = c.findListing(item.id);
      const code = c.listingCode(row.id);
      if (seenListings.has(row.id)) continue;
      seenListings.add(row.id);
      if (row.seller_id === user.id) throw new ApiError(400, `${code} là tin của chính bạn.`);
      let price;
      if (row.status === "active") price = row.list_price;
      else if (row.status === "held" && row.hold_buyer_id === user.id) price = row.hold_price; // giá đã chốt khi trả giá (F55)
      else throw new ApiError(409, `Tin ký gửi ${code} (${row.card_name}) không còn bán. Hãy xóa khỏi giỏ.`, { code: "LISTING_UNAVAILABLE", data: { listingId: row.id } });
      lines.push({ kind: "listing", listingId: row.id, name: `${row.card_name} · ${row.card_number} (${code})`, image: row.image, price, quantity: 1 });
    } else {
      // Sản phẩm của shop: giá hiện hành (đã tính flash sale) lấy từ CSDL
      const product = findProduct(item.id);
      const quantity = Number(item.quantity);
      if (!product) throw new ApiError(400, "Có sản phẩm không còn bán trong giỏ. Hãy xóa khỏi giỏ.", { code: "PRODUCT_UNAVAILABLE", data: { productId: Number(item.id) } });
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) throw new ApiError(400, "Số lượng không hợp lệ.");
      if (seenProducts.has(product.id)) throw new ApiError(400, "Giỏ hàng có sản phẩm bị lặp.");
      seenProducts.add(product.id);
      const stock = getStock(product.id);
      if (quantity > stock) throw new ApiError(409, `"${product.name}" chỉ còn ${stock} sản phẩm.`);
      lines.push({ kind: "product", productId: product.id, name: product.name, image: product.image, price: product.price, quantity });
    }
  }
  if (!lines.length) throw new ApiError(400, "Giỏ hàng đang trống.");
  return lines;
}

// Tính toàn bộ tiền của đơn. voucherCode rỗng = không dùng voucher.
function quote({ items, user, delivery, shipRegion, voucherCode }) {
  const lines = buildLines(items, user);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const shopSubtotal = lines.filter((l) => l.kind === "product").reduce((sum, line) => sum + line.price * line.quantity, 0);

  let voucher = null;
  let discount = 0;
  if (String(voucherCode || "").trim()) {
    const result = evaluateVoucher(voucherCode, { userId: user.id, shopSubtotal });
    voucher = result.voucher;
    discount = result.discount;
  }

  const region = delivery === "ship" ? shipRegion : "";
  if (delivery === "ship" && !SHIPPING.regions[region]) {
    throw new ApiError(400, "Hãy chọn khu vực giao hàng.", { field: "shipRegion" });
  }
  const shippingFee = shippingFeeFor(delivery, region, subtotal - discount);

  return { lines, subtotal, shopSubtotal, voucher, discount, shipRegion: region, shippingFee, total: subtotal - discount + shippingFee };
}

module.exports = { SHIPPING, shippingFeeFor, buildLines, quote };
