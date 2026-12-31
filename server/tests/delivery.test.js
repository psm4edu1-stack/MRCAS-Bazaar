import {it,expect} from 'vitest';
import {deliveryCharge} from '../src/store/delivery.js';
import {withinHours} from '../src/store/slots.js';
import {INDIAN_STATES,shippingPaise} from '../src/shared/shipping.mjs';
const address={state:'Tamil Nadu',country:'India',pin:'600001',city:'City',area:' North   District '};
const settings={eligible:['600001','600002'],excluded:['600003'],areas:'north district',exclusions:'South',tariff:'india-flat-v1',rates:{tamilNadu:6000,restOfIndia:10000},feePaise:null};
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
it('uses explicit approved integer rates and eligible PINs without a test fallback',()=>{
  const policy={...settings,rates:{tamilNadu:7123,restOfIndia:11345},eligible:['600002']};
  expect(()=>deliveryCharge(policy,address,200)).toThrow();
  expect(deliveryCharge(policy,{...address,pin:'600002'},200)).toBe(7123);
  expect(deliveryCharge(policy,{...address,pin:'600002',state:'Kerala'},200)).toBe(11345);
  for(const rates of [undefined,{},...[-1,0,1.5,'60',Infinity].map(tamilNadu=>({tamilNadu,restOfIndia:10000}))])
    expect(()=>deliveryCharge({...settings,rates},address,200)).toThrow();
});
it('checks the whole service duration against working days and overnight windows',()=>{
  const service={availability:{days:[1],opens:'22:00',closes:'02:00'}};
  const slot={eventDate:'2027-01-04',timeSlot:'23:45',durationMinutes:30};
  expect(withinHours(service,slot)).toBe(true);
  expect(withinHours(service,{...slot,eventDate:'2027-01-05',timeSlot:'01:30'})).toBe(true);
  for(const change of [{timeSlot:'21:59'},{eventDate:'2027-01-06'},{durationMinutes:0},{durationMinutes:136}])
    expect(withinHours(service,{...slot,...change})).toBe(false);
  expect(withinHours({},slot)).toBe(false);
});
it('never defaults missing or malformed policies to free or unrestricted shipping',()=>{
  for(const change of [{tariff:undefined},{feePaise:0},{freeFromPaise:10},{feePaise:-1},{eligible:[]},{freeFromPaise:0},
    {excluded:['600001']},{pinFees:[{pin:'600009',feePaise:0}]},{approved:true}])
    expect(()=>deliveryCharge({...settings,...change},address,1000)).toThrow(/announced/);
});
