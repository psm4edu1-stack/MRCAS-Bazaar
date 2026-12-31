// Pure calculation shared by the API, storefront, demo and admin UI.
export const INDIAN_STATES = Object.freeze([
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
  'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]);

// Static demo and synthetic tests only. The order API requires explicit approved rates.
export const previewRates=Object.freeze({tamilNadu:6000,restOfIndia:10000});
export function shippingPaise(subtotal, {state, country} = {}, rates) {
  if (!Number.isSafeInteger(subtotal) || subtotal < 0) throw new RangeError('Invalid product subtotal.');
  if (subtotal === 0) return 0;
  if (country !== 'India' || !INDIAN_STATES.includes(state)) throw new RangeError('Select an Indian state or union territory.');
  if(![rates?.tamilNadu,rates?.restOfIndia].every(v=>Number.isSafeInteger(v)&&v>0))
    throw new RangeError('Shipping rates unavailable.');
  return state === 'Tamil Nadu' ? rates.tamilNadu : rates.restOfIndia;
}
