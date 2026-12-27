export function formatINR(amount) {
  const value = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildWhatsAppUrl(phoneNumber, message) {
  const digits = String(phoneNumber || '').replace(/^\+/, '');
  if (!/^[1-9]\d{7,14}$/.test(digits)) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function generateDemoOrderNumber(existingOrders = []) {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `MB-${yy}${mm}-`;
  const maxSeq = existingOrders.reduce((max, order) => {
    if (order.orderNumber?.startsWith(prefix)) {
      const seq = parseInt(order.orderNumber.slice(prefix.length), 10);
      return Number.isFinite(seq) && seq > max ? seq : max;
    }
    return max;
  }, 0);
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
