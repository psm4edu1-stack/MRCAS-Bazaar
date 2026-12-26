import test from 'node:test';
import assert from 'node:assert/strict';
import { observeSession } from '../src/context/observeSession.js';
import { loadShopping } from '../src/context/loadShopping.js';

test('late bootstrap and callbacks after unsubscribe cannot restore a logged-out user', async () => {
  let callback, resolve, unsubscribed = false;
  const events = [];
  const cleanup = observeSession({
    onAuthStateChange(fn) {
      callback = fn;
      return { data: { subscription: { unsubscribe() { unsubscribed = true; } } } };
    },
    getSession() { return new Promise(done => { resolve = done; }); }
  }, session => events.push(session));
  callback('SIGNED_OUT', null);
  resolve({ data: { session: { user: { id: 'old' } } } });
  await Promise.resolve();
  cleanup();
  callback('SIGNED_IN', {});
  assert.deepEqual(events, [null]);
  assert.equal(unsubscribed, true);
});

function clientWith(result) {
  const query = {
    select() { return this; },
    eq(column, id) { assert.equal(column, 'customer_id'); assert.equal(id, 'customer-A'); return this; },
    async maybeSingle() { return result; }
  };
  return { from(table) { assert.equal(table, 'customer_shopping'); return query; } };
}

test('loads only the requested customer and preserves both lists', async () => {
  const data = { cart: [{ qty: 2 }], wishlist: ['item'] };
  assert.deepEqual(await loadShopping(clientWith({ data }), 'customer-A', () => true), data);
});

test('database errors are not treated as empty lists', async () => {
  await assert.rejects(loadShopping(clientWith({ error: new Error('Unavailable') }), 'customer-A', () => true), /Unavailable/);
});

test('account switch cancels missing-row initialization', async () => {
  assert.equal(await loadShopping(clientWith({ data: null }), 'customer-A', () => false), undefined);
});
