import { z } from 'zod';
import { EventEmitter } from 'node:events';

export const pricingEvents = new EventEmitter();
pricingEvents.setMaxListeners(0);

export const productOfferSchema = z.object({
  enabled: z.boolean(),
  price: z.number().finite().nonnegative().multipleOf(0.01),
  startDate: z.string().date(),
  endDate: z.string().date(),
}).refine(o => o.startDate <= o.endDate, 'End date must not precede start date.').nullable().optional();

// Dates are inclusive calendar days in Madurai, independent of the host timezone.
export function sellingProduct(product, now = Date.now(), campaigns = []) {
  const { offer, ...item } = product;
  if (item.categorySlug === 'services' || item.type === 'service') return item;
  let price = item.price;
  let offerEndsAt;
  // Never stack discounts. Compare each against the original price.
  function consider(candidate, startDate, endDate) {
    const start = Date.parse(startDate + 'T00:00:00+05:30');
    const end = Date.parse(endDate + 'T00:00:00+05:30') + 86400000;
    if (start <= now && now < end && candidate >= 0 && candidate < price) {
      price = candidate;
      offerEndsAt = end;
    }
  }
  if (offer?.enabled) consider(offer.price, offer.startDate, offer.endDate);
  for (const campaign of campaigns) {
    if (!campaign.isActive || !campaign.productIds?.includes(item.id)) continue;
    const value = Number(campaign.discountValue);
    const paise = Math.round(item.price * 100);
    const discount = campaign.discountType === 'percent'
      ? Math.round(paise * value / 100) : Math.round(value * 100);
    consider((paise - discount) / 100, campaign.startDate, campaign.endDate);
  }
  if (!offerEndsAt) return item;
  return {
    ...item,
    originalPrice: item.price,
    price,
    discountPercent: Number(((item.price - price) / item.price * 100).toFixed(2)),
    offerEndsAt,
  };
}
