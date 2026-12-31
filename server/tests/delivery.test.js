import {it,expect} from 'vitest';
import {deliveryCharge} from '../src/store/delivery.js';
import {INDIAN_STATES,shippingPaise} from '../src/shared/shipping.mjs';
const address={state:'Tamil Nadu',country:'India',pin:'600001',city:'City',area:' North   District '};
const settings={eligible:['600001','600002'],excluded:['600003'],areas:'north district',exclusions:'South',tariff:'india-flat-v1',feePaise:null};
it('charges once per physical order for all Indian states and UTs',()=>{
  expect(new Set(INDIAN_STATES).size).toBe(36);
  for (const state of INDIAN_STATES) {
    const fee=state==='Tamil Nadu'?6000:10000;
    expect(deliveryCharge(settings,{...address,state},25000)).toBe(fee);
    expect(deliveryCharge(settings,{...address,state},600000)).toBe(fee);
  }
  expect(shippingPaise(0)).toBe(0);
});
it('rejects unsupported addresses regardless of subtotal',()=>{
  for(const change of [{country:'Nepal'},{state:'Unknown'},{pin:'600003'},{pin:'600005'},{area:'South'},{city:'South'},{area:'Outside'}])
    expect(()=>deliveryCharge(settings,{...address,...change},1000)).toThrow(/unavailable/);
});
it('never defaults missing or malformed policies to free or unrestricted shipping',()=>{
  for(const change of [{tariff:undefined},{feePaise:0},{freeFromPaise:10},{feePaise:-1},{eligible:[]},{freeFromPaise:0},
    {excluded:['600001']},{pinFees:[{pin:'600009',feePaise:0}]},{approved:true}])
    expect(()=>deliveryCharge({...settings,...change},address,1000)).toThrow(/announced/);
});
