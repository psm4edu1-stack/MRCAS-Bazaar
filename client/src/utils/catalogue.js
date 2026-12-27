export function stockLimit(product) {
  if (!product || product.status !== 'active' || product.type === 'service') return 0;
  if (product.type === 'custom') return Infinity;
  return Number.isSafeInteger(product.stockQty) && product.stockQty > 0 ? product.stockQty : 0;
}

export function remainingStock(product, cart) {
  const used = cart.reduce((n, line) => line.productId === product.id ? n + line.qty : n, 0);
  return Math.max(0, stockLimit(product) - used);
}

// The customer API accepts at most 50 units per configured cart line.
export function optionLimit(product, cart, colour='', size='', note='') {
  const line = cart.find(x=>x.productId===product.id && (x.selectedColour||'')===colour &&
    (x.selectedSize||'')===size && (x.personalisationNote||'')===note.trim());
  return Math.max(0, Math.min(50-(line?.qty || 0), remainingStock(product,cart)));
}

export function availability(product) {
  if (product.readOnly) return 'Preview only';
  if (product.status !== 'active') return 'Unavailable';
  if (product.type === 'custom') return 'Made to order';
  if (!Number.isSafeInteger(product.stockQty)) return 'Check availability';
  return stockLimit(product) ? 'In stock' : 'Out of stock';
}

export function productPhotos(product) {
  const photos = [];
  const seen = new Set();
  for (const item of [...(product.images || []), product.image]) {
    const photo = typeof item === 'string' ? {url:item} : item;
    const url = photo?.url || photo?.src;
    if (!url || seen.has(url)) continue;
    [url, photo.thumbnail, photo.thumb].filter(Boolean).forEach(src => seen.add(src));
    photos.push({...photo, url, thumbnail:photo.thumbnail || url,
      thumb:photo.thumb || photo.thumbnail || url, alt:photo.alt || product.name});
    if (photos.length === 4) break;
  }
  return photos;
}

export function enquiryText(product, price, origin) {
  return encodeURIComponent([
    'Hello MRCAS Bazaar, could you confirm the availability of this product?',
    product.name, price, origin + '/product/' + encodeURIComponent(product.slug)
  ].join('\n'));
}
