import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderDraft,requestLink} from '../client/src/pages/customer/codRequest.mjs';

const item={id:'one',productId:'one',cartKey:'sku',status:'active',slug:'bag',name:'Bag',qty:2,
  price:12.5,stockQty:3,phone:'private-phone',notes:'private-note',address:'private-address'};
const address={country:'India',name:'Fixture',phone:'9000000000',house:'1',street:'Main',area:'Park',city:'City',state:'Tamil Nadu',pin:'600001'};
const quote=items=>orderDraft(items,address);
test('COD draft totals use paise and include only the selected delivery fields',()=>{
  const result=quote([item]);
  assert.match(result.message,/Bag[\s\S]*Quantity: 2[\s\S]*Price: ₹12.50/);
  assert.match(result.message,/Product Subtotal: ₹25/);
  assert.match(result.message,/Shipping Charges: ₹60/);
  assert.match(result.message,/Total Payable: ₹85/);
  assert.match(result.message,/Customer Name: Fixture/);
  assert.doesNotMatch(result.message,/private-|reference|sku|token|one\b/i);
  assert.equal(orderDraft([item],{...address,state:'Delhi'}).payable,'₹125');
  assert.equal(orderDraft([item],{}).pendingFee,true);
  assert.equal(orderDraft([item],{...address,pin:'234'}).message,'');
});
test('duplicate lines exceeding available inventory and custom items fail closed',()=>{
  assert.ok(quote([item,item],0).error);
  assert.ok(quote([{...item,type:'custom'}],0).error);
});
test('preview, absent approval and missing server number suppress WhatsApp links',()=>{
  const settings={whatsappOrderingEnabled:true,whatsappNumber:'12025550123'};
  assert.equal(requestLink(settings,'request',true),'');
  assert.equal(requestLink({...settings,whatsappOrderingEnabled:false},'request',false),'');
  assert.equal(requestLink({whatsappOrderingEnabled:true},'request',false),'');
  assert.equal(new URL(requestLink(settings,'a & b',false)).searchParams.get('text'),'a & b');
});
