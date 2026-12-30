import {stockLimit} from '../../utils/catalogue.js';
import {buildWhatsAppUrl,formatINR} from '../../utils/formatters.js';

export function requestLink(settings, message, preview) {
  if (preview!==false || settings?.whatsappOrderingEnabled!==true || !message) return '';
  return buildWhatsAppUrl(settings.whatsappNumber,message);
}

export const paymentLabel = 'Cash on Delivery (COD)';

function paise(value) {
  if (typeof value !== 'number' || value < 0 || !Number.isSafeInteger(Math.round(value * 100))) return null;
  const cents = Math.round(value * 100);
  return cents / 100 === value ? cents : null;
}

function validChoice(options, choice) {
  return options?.length ? Array.isArray(options) && options.includes(choice) : !choice;
}

// Use catalogue fields only. Never serialize the cart, notes or contact form.
export function orderDraft(cart, fee, discount, site) {
  if (!cart.length) return {error:'Add an item to start an order.'};
  const counts = new Map();
  const lines = ['Hello MRCAS Bazaar, please confirm availability and the final amount.', ''];
  const origin = URL.canParse(site) ? new URL(site) : null;
  const money = amount => formatINR(amount / 100);
  let subtotal = 0;
  for (const item of cart) {
    const {id, productId, name, qty, selectedSize, selectedColour, slug} = item;
    const unit = paise(item.price);
    if (item.type==='custom' || !id || id !== productId || !name || !slug || item.readOnly || !unit ||
        !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return {error:'Check unavailable items, quantities and prices before ordering.'};
    }
    const count = (counts.get(id) || 0) + qty;
    if (count > stockLimit(item)) return {error:`Not enough stock for ${name}. Reduce the quantity or remove it.`};
    counts.set(id, count);
    if (!validChoice(item.sizes, selectedSize) || !validChoice(item.colours, selectedColour)) {
      return {error:`Choose the available size and colour again for ${name}.`};
    }
    subtotal += unit * qty;
    lines.push([name, selectedSize && 'Size: ' + selectedSize, selectedColour && 'Colour: ' + selectedColour]
      .filter(Boolean).join(' · '), `${qty} × ${money(unit)} = ${money(unit * qty)}`);
    if (origin?.protocol === 'https:' && !origin.username && !origin.password && !/^\.{1,2}$/.test(slug)) {
      lines.push(origin.origin + '/product/' + encodeURIComponent(slug));
    }
    lines.push('');
  }
  const delivery = paise(fee);
  const reduction = paise(discount);
  if (!Number.isSafeInteger(subtotal) || reduction === null || reduction > subtotal) {
    return {error:'Review the cart total and discount.'};
  }
  lines.push('Fulfilment: Delivery');
  lines.push('Payment method: ' + paymentLabel, 'Subtotal: ' + money(subtotal));
  if (reduction) lines.push('Discount: −' + money(reduction));
  const feeLabel = delivery === null ? 'Awaiting confirmation' : money(delivery);
  lines.push('Delivery fee: ' + feeLabel);
  const total = subtotal - reduction + (delivery ?? 0);
  if (!Number.isSafeInteger(total)) return {error:'Review the cart total.'};
  const payable = delivery === null ? 'Awaiting delivery fee' : money(total);
  lines.push('Total payable: ' + payable);
  return {message:lines.join('\n'), subtotal:money(subtotal), feeLabel, payable, pendingFee:delivery === null};
}
