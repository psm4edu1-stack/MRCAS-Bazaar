import test from 'node:test';
import assert from 'node:assert/strict';
import {indianMobile,returnPath} from '../client/src/pages/customer/phoneEntry.mjs';
import {orderCsv} from '../admin/src/pages/orderCsv.mjs';

test('Indian numbers normalize without accepting overseas or invalid numbers',()=>{
  assert.equal(indianMobile('+91 98765-43210'),'+919876543210');
  for(const input of ['1234567890','+449876543210','9876543210x',null]) assert.equal(indianMobile(input),null);
});
test('login destinations stay in the storefront',()=>{
  for(const input of ['//example.org','https://example.org','/login','/\\example.org']) assert.equal(returnPath(input),'/account');
  assert.equal(returnPath('/shop/bags?q=bag'),'/shop/bags?q=bag');
});
test('financial CSV excludes contacts and neutralizes formulas',()=>{
  const result=orderCsv([{orderNumber:' =1+2',customerName:'PRIVATE',phone:'PRIVATE',orderStatus:'Delivered',paymentStatus:'Uncollected'}]);
  assert.ok(result.includes("' =1+2"));
  assert.ok(!result.includes('PRIVATE'));
  assert.ok(result.includes('"Uncollected","Delivered"'));
});
