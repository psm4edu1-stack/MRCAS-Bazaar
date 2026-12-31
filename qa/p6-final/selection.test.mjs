import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cartSelection,draft} from '../../shopping.mjs';

const line = (id,price) => ({
  id,productId:id,cartKey:id,slug:id,name:'Item '+id,status:'active',qty:1,stockQty:3,price
});
const address={country:'India',name:'Fixture',phone:'9000000000',house:'1',street:'Main',area:'Park',city:'City',state:'Tamil Nadu',pin:'600001'};
const cart=[249,349,150,129,199].map((price,i)=>line(String(i),price));
test('selection is independent of stored lines and only selected products enter the draft',()=>{
  const excluded=new Set(['3','4']);
  const {selected,subtotal}=cartSelection(cart,excluded);
  assert.equal(subtotal,748);
  assert.equal(selected.length,3);
  const text=draft(selected,String,address);
  assert.match(text,/Product Subtotal: 748/);
  assert.doesNotMatch(text,/Item [34]/);
  assert.equal(cart.length,5);
  assert.equal(cartSelection([...cart,line('new',90)],excluded).subtotal,838);
  assert.equal(cartSelection(cart.slice(1),excluded).subtotal,499);
  assert.equal(cartSelection([{...cart[0],qty:2},...cart.slice(1)],excluded).subtotal,997);
  const none=cartSelection(cart,new Set(cart.map(x=>x.cartKey)));
  assert.ok(none.error);
  assert.equal(none.subtotal,0);
  assert.equal(draft(none.selected,String,address),'');
});
test('variants select separately but share available stock',()=>{
  const lines=['red','blue'].map(colour=>({...line('pin',99),cartKey:colour,
    colours:['red','blue'],selectedColour:colour,qty:2}));
  assert.ok(cartSelection(lines,new Set()).error);
  assert.equal(draft(lines,String,address),'');
  const one=cartSelection(lines,new Set(['red']));
  assert.equal(one.subtotal,198);
  assert.match(draft(one.selected,String,address),/blue/);
  for(const bad of [{stockQty:0},{selectedColour:'missing'},{price:-1},{status:'archived'}])
    assert.equal(cartSelection([{...lines[0],...bad}],new Set()).eligible.size,0);
});
test('active offer applies and expired offer reverts to the catalogue price',()=>{
  const offer={...line('offer',89),originalPrice:129,offerEndsAt:Date.now()+60000};
  assert.equal(cartSelection([offer],new Set()).subtotal,89);
  assert.equal(cartSelection([{...offer,offerEndsAt:1}],new Set()).subtotal,129);
});
