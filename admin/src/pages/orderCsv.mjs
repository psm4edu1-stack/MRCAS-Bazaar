export function orderCsv(orders) {
  function cell(value) {
    const text=String(value ?? '').replace(/[\r\n\t]/g,' ');
    return '"' + (/^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(text) ? "'" : '') + text.replaceAll('"','""') + '"';
  }
  return [['Reference','Date','Method','Subtotal','Discount','Shipping','Total','Payment','Fulfilment'],
    ...orders.map(o=>[o.orderNumber,o.createdAt,o.paymentMethod,o.subtotal,o.discountAmount,
      o.shippingFee,o.total,o.paymentStatus,o.orderStatus])]
    .map(row=>row.map(cell).join(',')).join('\r\n');
}
