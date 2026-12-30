import {it,expect} from 'vitest';
import {deliveryCharge} from '../src/store/delivery.js';
const address={pin:'600001',city:'City',area:' North   District '};
const settings={eligible:['600001','600002'],excluded:['600003'],areas:'north district',exclusions:'South',feePaise:200};
it('charges the configured fixed amount, an explicit zero or a PIN override in integer paise',()=>{
  expect(deliveryCharge(settings,address,1000)).toBe(200);
  expect(deliveryCharge({...settings,feePaise:0},address,1000)).toBe(0);
  const zones={...settings,pinFees:[{pin:'600001',feePaise:50}],freeFromPaise:1000};
  expect(deliveryCharge(zones,address,999)).toBe(50);
  expect(deliveryCharge(zones,address,1000)).toBe(0);
  expect(deliveryCharge(zones,{...address,pin:'600002'},999)).toBe(200);
});
it('rejects unsupported addresses even when eligible for free shipping',()=>{
  for(const change of [{pin:'600003'},{pin:'600005'},{area:'South'},{city:'South'},{area:'Outside'}])
    expect(()=>deliveryCharge({...settings,freeFromPaise:1},{...address,...change},1000)).toThrow(/unavailable/);
});
it('never defaults missing or malformed policies to free or unrestricted shipping',()=>{
  for(const change of [{feePaise:null},{feePaise:-1},{eligible:[]},{freeFromPaise:0},
    {excluded:['600001']},{pinFees:[{pin:'600009',feePaise:0}]},{approved:true}])
    expect(()=>deliveryCharge({...settings,...change},address,1000)).toThrow(/announced/);
});
