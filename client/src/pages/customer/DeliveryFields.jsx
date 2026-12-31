import {INDIAN_STATES} from '../../../../shipping.mjs';

const deliveryFields = [
  ['name', 'Full name', 'name'],
  ['phone', 'Phone number', 'tel-national', '[6-9][0-9]{9}', 'Enter a 10-digit Indian mobile number starting with 6–9.'],
  ['house', 'House or flat number', 'address-line1'],
  ['street', 'Street', 'address-line2'],
  ['area', 'Area', 'address-line3'],
  ['city', 'City', 'address-level2'],
  ['state', 'State', 'address-level1'],
  ['pin', 'PIN code', 'postal-code', '[1-9][0-9]{5}', 'Enter a six-digit PIN code that does not start with zero.'],
  ['landmark', 'Landmark (optional)', 'off'],
  ['instructions', 'Delivery instructions (optional)', 'off'],
];

export function DeliveryFields({delivery,setDelivery,disabled=false,errors={},onEdit,preview=false}){
  return <div className="grid gap-4 sm:grid-cols-2">
    {deliveryFields.map(([key,label,autoComplete,pattern,hint])=>{
      const id='delivery-'+key;
      const common={id,name:key,disabled,autoComplete:preview?'off':autoComplete,
        value:delivery[key]||'',required:!['landmark','instructions'].includes(key),
        onChange:event=>{setDelivery({...delivery,[key]:event.target.value});onEdit?.(id)},
        className:'min-h-11 w-full min-w-0 rounded-lg border border-charcoal bg-white px-3 text-base focus:ring-2 focus:ring-midnight',
        'aria-invalid':!!errors[id],'aria-describedby':hint||errors[id]?id+'-help':undefined};
      return <div key={key} className="min-w-0">
        <label className="block font-semibold mb-1" htmlFor={id}>{label}</label>
        {key==='state'?<select {...common}>
          <option value="">State or union territory</option>
          {INDIAN_STATES.map(state=><option key={state}>{state}</option>)}
        </select>:<input {...common} type={key==='phone'?'tel':'text'} pattern={pattern||(common.required?'.*\\S.*':undefined)}
          data-hint={hint} inputMode={pattern?'numeric':'text'} maxLength={key==='instructions'?300:120}/>}
        {(hint||errors[id])&&<p id={id+'-help'} className="mt-1">{errors[id]||hint}</p>}
      </div>;
    })}
    <label className="block font-semibold">Country<input className="w-full min-h-11 px-3" readOnly name="country" value="India"/></label>
  </div>;
}
