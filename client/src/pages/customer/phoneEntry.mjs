export function indianMobile(input) {
  const digits=String(input).replace(/[ -]/g,'').replace(/^\+91/,'');
  return /^[6-9]\d{9}$/.test(digits) ? '+91'+digits : null;
}

export function returnPath(path) {
  return typeof path==='string' && /^\/(cart|checkout|account|wishlist|services|shop|product|order-confirmation)?(\/|[?#]|$)/.test(path)
    && !path.startsWith('//') && !/[\\\s]/.test(path) ? path : '/account';
}
