import {orderSummary} from '../../../../shopping.mjs';
import {buildWhatsAppUrl,formatINR} from '../../utils/formatters.js';

export function requestLink(settings, message, preview) {
  if (preview!==false || settings?.whatsappOrderingEnabled!==true || !message) return '';
  return buildWhatsAppUrl(settings.whatsappNumber,message);
}

export const paymentLabel = 'Cash on Delivery (COD)';

export function orderDraft(cart,address,rates) {
  return orderSummary(cart,formatINR,address,rates);
}
