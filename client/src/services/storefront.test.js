import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStorefront } from './storefront.js';

test('read-only catalogue cards have active status, unique links and matching category filters', () => {
  const products = ['Accessories','Home Decor','Home Decor','Home Decor',
    'Accessories','Home Decor','Others','Others'].map((category, i) => ({
    category:'[Demo] ' + category, price:100 + i, description:'Sample',
    name:i ? 'Sample ' + i : '[Demo] Kundan & Silk Thread Bangles Set',
  }));
  const result = normalizeStorefront({readOnly:true, products});
  assert.equal(result.products.filter(p => p.status === 'active').length, 8);
  assert.equal(new Set(result.products.map(p => p.id)).size, 8);
  assert.equal(new Set(result.products.map(p => p.slug)).size, 8);
  assert.deepEqual(result.categories.map(c => [c.slug,
    result.products.filter(p => p.categorySlug === c.slug).length]),
    [['accessories',2],['home-decor',4],['others',2]]);
  assert.equal(result.products[0].image, '/images/kundan-bangles.svg');
  assert.equal(result.products[0].shortDescription, 'Sample');
  assert.deepEqual(result.makers, []);
});

test('full API data passes through and explicit drafts stay hidden in preview', () => {
  const full = {dataMode:'supabase', products:[{id:'one',status:'draft'}]};
  assert.equal(normalizeStorefront(full), full);
  assert.deepEqual(normalizeStorefront({...full, readOnly:true}).products, []);
  assert.throws(() => normalizeStorefront({}), /Invalid storefront/);
});
