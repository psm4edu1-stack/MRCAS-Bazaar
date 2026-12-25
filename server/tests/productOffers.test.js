import { describe, expect, it } from 'vitest';
import { productOfferSchema, sellingProduct } from '../src/utils/productOffers.js';

const product = { price: 500, categorySlug: 'accessories' };
const offer = { enabled: true, price: 450, startDate: '2026-12-20', endDate: '2026-12-23' };
const at = (time, changes = {}) => sellingProduct({ ...product, offer: { ...offer, ...changes } }, Date.parse(time));

describe('product offers', () => {
  it('applies only assigned campaigns, without stacking discounts or mutating catalogue prices', () => {
    const now = Date.parse('2026-12-22T12:00:00Z');
    const item = { ...product, id: 'selected' };
    const campaign = {
      productIds: [item.id], isActive: true, discountType: 'percent', discountValue: 15,
      startDate: offer.startDate, endDate: offer.endDate,
    };
    const price = changes => sellingProduct(item, now, [{ ...campaign, ...changes }]).price;
    expect(price({})).toBe(425);
    expect(price({ discountValue: 20 })).toBe(400);
    expect(price({ discountType: 'fixed', discountValue: 25 })).toBe(475);
    expect(price({ productIds: [] })).toBe(500);
    expect(price({ productIds: ['other'] })).toBe(500);
    expect(price({ isActive: false })).toBe(500);
    expect(price({ endDate: '2026-12-21' })).toBe(500);
    expect(price({ startDate: '2026-12-23' })).toBe(500);
    expect(sellingProduct({ ...item, offer }, now, [campaign]).price).toBe(425);
    expect(item.price).toBe(500);
  });

  it('includes both calendar dates and ends at midnight IST', () => {
    expect(at('2026-12-19T18:29:59Z')).toEqual(product);
    expect(at('2026-12-19T18:30:00Z')).toMatchObject({ price: 450, originalPrice: 500, discountPercent: 10 });
    expect(at('2026-12-23T18:29:59Z').price).toBe(450);
    expect(at('2026-12-23T18:30:00Z')).toEqual(product);
  });

  it('excludes absent, disabled and invalid discounts without changing base prices', () => {
    expect(sellingProduct(product)).toEqual(product);
    for (const changes of [{ enabled: false }, { price: 500 }, { price: 501 }, { price: -1 }]) {
      expect(at('2026-12-22T12:00:00Z', changes)).toEqual(product);
    }
    expect(at('2026-12-22T12:00:00Z', { price: 0 }).discountPercent).toBe(100);
  });

  it('rejects invalid dates and non-currency amounts, and accepts removal', () => {
    for (const changes of [{ price: -1 }, { price: 10.001 }, { endDate: '2026-12-19' }, { startDate: '2026-02-30' }]) {
      expect(productOfferSchema.safeParse({ ...offer, ...changes }).success).toBe(false);
    }
    expect(productOfferSchema.parse(null)).toBeNull();
  });
});
