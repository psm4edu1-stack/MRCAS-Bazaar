import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderDraft,requestLink} from '../client/src/pages/customer/codRequest.mjs';

const item={id:'one',productId:'one',status:'active',slug:'bag',name:'Bag',qty:2,
  price:12.5,stockQty:3,phone:'private-phone',notes:'private-note',address:'private-address'};
const quote=(items,fee)=>orderDraft(items,fee,0,'https://shop.example.invalid');
test('COD draft totals use paise and exclude private fields',()=>{
  const result=quote([item],5);
  assert.match(result.message,/Bag[\s\S]*2 × ₹12.50 = ₹25/);
  assert.match(result.message,/Total payable: ₹30/);
  assert.doesNotMatch(result.message,/private-/);
  assert.equal(quote([item],null).pendingFee,true);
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
