import {deliveryDraftSchema} from '../routes/admin.schemas.js';
import {shippingPaise} from '../shared/shipping.mjs';

const locations=text=>text.split(/[\n,;]+/).map(normalize).filter(Boolean);
const normalize=text=>text.trim().toLowerCase().replace(/\s+/g,' ');
const reject=(status,message)=>{throw Object.assign(new Error(message),{status})};

export function approvedPolicy(value){
  const result=deliveryDraftSchema.safeParse(value);
  // A prior fee or free delivery approval cannot activate a different tariff.
  if(!result.success||!result.data.rates||result.data.tariff!=='india-flat-v1'||result.data.feePaise!==null||
     result.data.freeFromPaise!=null||result.data.pinFees?.length||!result.data.eligible.length)
    reject(503,'Delivery details will be announced soon');
  return result.data;
}

// A positive PIN allowlist is mandatory. Optional named areas restrict it further.
export function deliveryCharge(value,address,subtotal){
  const config=approvedPolicy(value);
  if(!Number.isSafeInteger(subtotal)||subtotal<=0)reject(409,'Invalid subtotal.');
  const area=normalize(address.area);
  const allowed=locations(config.areas),blocked=locations(config.exclusions);
  if(!config.eligible.includes(address.pin)||config.excluded.includes(address.pin)||
     !area||blocked.includes(area)||blocked.includes(normalize(address.city))||
     (allowed.length&&!allowed.includes(area)))reject(422,'Delivery unavailable for this address.');
  try { return shippingPaise(subtotal,address,config.rates); }
  catch { reject(422,'Delivery unavailable for this address.'); }
}

export async function lockedDelivery(client){
  const {rows}=await client.query(
    'SELECT approved FROM bazaar.delivery_draft WHERE singleton AND active AND approved=draft FOR SHARE');
  return approvedPolicy(rows[0]?.approved);
}
