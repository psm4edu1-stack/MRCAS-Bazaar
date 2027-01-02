import {useEffect,useRef,useState} from 'react';
import {X,CheckCircle2,ArrowRight} from 'lucide-react';
import {createPortal} from 'react-dom';
import {useNavigate,useSearchParams} from 'react-router-dom';
import SmartImage from '../../components/common/SmartImage';
import {useStore} from '../../context/StoreContext';
import {apiRequest} from '../../services/apiClient';
import {formatINR} from '../../utils/formatters';
import {INDIAN_STATES} from '../../../../shipping.mjs';
import {emptyServiceAddress,formatServiceAddress,serviceAddressError} from '../../../../server/src/shared/serviceAddress.mjs';

const price=s=>!s.demo && s.priceApproved===true && s.startingPrice!=null
  ? 'From '+formatINR(s.startingPrice) : 'Ask the team for pricing';

function Booking({service,close,previewOnly}) {
  const navigate=useNavigate();
  const {user,blockedDates,submitServiceBooking}=useStore();
  const dialog=useRef(null), title=useRef(null), lock=useRef(false);
  const [step,setStep]=useState(1),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[receipt,setReceipt]=useState(null);
  const [form,setForm]=useState(()=>({id:crypto.randomUUID(),serviceId:service.id,
    customerName:user?.name||'',phone:user?.phone||'',serviceAddress:emptyServiceAddress,eventDate:'',timeSlot:'',notes:''}));
  const address=form.serviceAddress;
  const [times,setTimes]=useState([]);
  const [slotNote,setSlotNote]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    if(previewOnly || !form.eventDate || step!==2)return;
    const controller=new AbortController();
    setTimes([]);
    setSlotNote('Checking available times…');
    const query=new URLSearchParams({serviceId:service.id,date:form.eventDate});
    apiRequest('/customer/service-times?'+query,{signal:controller.signal}).then(({times})=>{
      if(controller.signal.aborted)return;
      setTimes(times);
      setSlotNote(times.length?'Choose an available time.':'No times available. Choose another date.');
    }).catch(()=>{if(!controller.signal.aborted)setSlotNote('Could not load times. Please retry.')});
    return ()=>controller.abort();
  },[previewOnly,form.eventDate,service.id,step,refresh]);
  function setAddress(name,value){
    setForm(prev=>({...prev,serviceAddress:{...prev.serviceAddress,[name]:value}}));
  }
  function addressField(name,label,props={}){
    return <label className="market-label min-w-0">{label}
      <input className="market-field" type="text" required={name!=='landmark'} name={name}
        maxLength={120} value={address[name]} {...props} onChange={e=>setAddress(name,e.target.value)}/>
    </label>;
  }
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{title.current.focus();dialog.current.scrollTop=0},[step]);
  function field(name,label,type='text',props={}) {
    return <label className="market-label">{label}
      <input className="market-field" type={type} required name={name}
        aria-describedby={name==='phone'?'booking-phone-hint':undefined} value={form[name]} {...props}
        onChange={e=>setForm({...form,[name]:e.target.value})}/>
      {name==='phone' && <span id="booking-phone-hint" className="block mt-1 text-sm font-normal">10 digits, with or without +91</span>}
    </label>;
  }
  async function submit(event) {
    event.preventDefault();
    if(lock.current)return;
    setError('');
    if(!previewOnly && !user) return navigate('/login',{state:{from:'/services?book='+service.id,message:'Sign in to request an appointment.'}});
    if(step===2){
      if(!previewOnly&&!times.includes(form.timeSlot))return setError('Select an available time.');
      if(form.customerName.trim().length<2)return setError('Enter at least two letters for your full name.');
      const invalidAddress=serviceAddressError(address);
      if(invalidAddress)return setError(invalidAddress);
      if(blockedDates.some(d=>d.date===form.eventDate))return setError('This date is unavailable. Choose another day.');
      if(Date.parse(form.eventDate+'T'+form.timeSlot+':00+05:30')<=Date.now())return setError('Choose a future time in India.');
    }
    if(step<3){setStep(step+1);return}
    if(previewOnly)return;
    lock.current=true;setBusy(true);
    try{
      const booking=await submitServiceBooking(form);
      if(!booking?.bookingNumber)throw Error('Booking was not confirmed. Retry with the same details.');
      setReceipt(booking);setStep(4);
    }catch(err){setError(err.message)}
    finally{lock.current=false;setBusy(false)}
  }
  return <dialog ref={dialog} aria-labelledby="booking-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}
    className="m-auto max-h-[90dvh] w-[min(94vw,36rem)] rounded-2xl bg-white text-midnight shadow-panel backdrop:bg-midnight/60">
    <div className="p-5 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{receipt?'Request saved':'Step '+step+' of 3'}</p>
        <button disabled={busy} className="p-2 rounded-full hover:bg-ivory" aria-label="Close booking" onClick={close}><X/></button>
      </div>
      <h2 id="booking-title" className="font-semibold mt-2 mb-5" tabIndex={-1} ref={title}>
        {[service.name,'Your details','Review your booking','Booking request received'][step-1]}
      </h2>
      {receipt?<div className="space-y-4">
        <CheckCircle2 className="text-emerald-700" size={32}/>
        <p role="status">{service.name} requested for {form.eventDate} at {form.timeSlot} IST. Your slot is pending confirmation.</p>
        <p className="wrap-anywhere">{formatServiceAddress(receipt.serviceAddress||address)}</p>
        <p className="text-sm break-all">Reference: {receipt.bookingNumber}</p>
        <button className="market-action" onClick={close}>Done</button>
      </div>:<form onSubmit={submit} className="space-y-5">
        {step===1 && <>
          <SmartImage src={service.banner || service.image} alt={service.name} className="w-full h-44 object-contain rounded-xl bg-ivory"/>
          <p>{service.description}</p><strong>{price(service)}</strong>
          {!service.demo && service.durationApproved===true && service.durationMinutes>0 && <p>Estimated duration {service.durationMinutes} minutes</p>}
          <p className="text-sm">{previewOnly?'Preview an appointment request. No information will be sent.':'The styling team will confirm the service location, final price and availability.'}</p>
        </>}
        {step===2 && <div className="grid gap-4 sm:grid-cols-2">
          <p className="sm:col-span-2 text-sm">{previewOnly?'Preview only. Use sample details. Nothing will be sent or reserved.':'Choose your preferred time in India. Requests are subject to confirmation.'}</p>
          {field('customerName','Full name','text',{autoComplete:'name',minLength:2,maxLength:100})}
          {field('phone','Contact number','tel',{autoComplete:'tel',pattern:'(\\+91)?[6-9][0-9]{9}',title:'Indian mobile number, 10 digits with optional +91'})}
          {field('eventDate','Preferred date','date',{min:today,onChange:e=>{
            setTimes([]);setSlotNote('');setForm({...form,eventDate:e.target.value,timeSlot:''});
          }})}
          {previewOnly?field('timeSlot','Preferred time (IST)','time'):
            <label className="market-label">Available time (IST)
              <select className="market-field" required value={form.timeSlot} disabled={!times.length}
                onChange={e=>setForm({...form,timeSlot:e.target.value})}>
                <option value="">Choose time</option>
                {times.map(time=><option key={time}>{time}</option>)}
              </select>
            </label>}
          {!previewOnly&&form.eventDate&&<div className="sm:col-span-2 text-sm">
            <span role="status">{slotNote}</span>{' '}
            <button type="button" className="underline" onClick={()=>setRefresh(n=>n+1)}>Refresh times</button>
          </div>}
          <fieldset className="sm:col-span-2 min-w-0 grid gap-4 sm:grid-cols-2">
            <legend className="font-semibold mb-2">Service address</legend>
            {addressField('house','House or flat number')}
            {addressField('street','Street')}
            {addressField('area','Area')}
            {addressField('landmark','Landmark (optional)')}
            {addressField('city','City',{autoComplete:'address-level2'})}
            <label className="market-label min-w-0">State or union territory
              <select className="market-field w-full" name="state" required value={address.state}
                onChange={e=>setAddress('state',e.target.value)}>
                <option value="">Choose a state or UT</option>
                {INDIAN_STATES.map(state=><option key={state}>{state}</option>)}
              </select>
            </label>
            {addressField('pin','PIN code',{inputMode:'numeric',autoComplete:'postal-code',maxLength:6,pattern:'[1-9][0-9]{5}',title:'Six-digit Indian PIN code'})}
          </fieldset>
          <label className="market-label sm:col-span-2">Additional requirements (optional)
            <textarea className="market-field" rows={3} maxLength={1000} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/>
          </label>
        </div>}
        {step===3 && <dl className="divide-y divide-sand">
          {[['Service',service.name],['Price',price(service)],['Name',form.customerName],['Phone',form.phone],['Service address',formatServiceAddress(address)],
            ['Date',form.eventDate],['Time',form.timeSlot+' IST'],['Requirements',form.notes||'None']].map(([key,value])=>
            <div key={key} className="grid grid-cols-[35%_1fr] gap-2 py-2 text-sm"><dt>{key}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>)}
        </dl>}
        {error && <p role="alert" className="text-red-800 text-sm">{error}</p>}
        <div className="flex justify-end items-center gap-5 border-t border-sand pt-4">
          {step>1 && <button type="button" disabled={busy} onClick={()=>{setStep(step-1);setError('')}}>Back</button>}
          {previewOnly && step===3 ? <button type="button" className="market-action" onClick={close}>Close preview</button> :
          <button type="submit" className="market-action" disabled={busy}>{busy?'Saving...':!previewOnly && !user?'Sign in to continue':step===3?'Confirm Booking':'Continue'}<ArrowRight size={16}/></button>}
        </div>
      </form>}
    </div>
  </dialog>;
}

const artwork={
  "Mehendi": {
    "image": "/bazaar/mehendi.webp",
    "description": "Traditional and artistic henna designs for celebrations, cultural events and special occasions."
  },
  "Nail Art": {
    "image": "/bazaar/nail-art.webp",
    "description": "Creative nail designs, decorative patterns and elegant nail styling."
  },
  "Hair-do": {
    "image": "/bazaar/hair-do.webp",
    "description": "Traditional and modern hairstyles for college events, celebrations and special occasions."
  },
  "Saree Pre-pleating": {
    "image": "/bazaar/saree.webp",
    "description": "Professional saree preparation and pleating for a neat, elegant traditional appearance."
  }
};
function presentation(service){
  const art=artwork[service.name];
  if (!art) return service;
  return {...service,image:service.image && !service.image.startsWith('/images/')?service.image:art.image,
    description:service.demo || !service.description ? art.description : service.description};
}
export default function ServicesPage({previewOnly=false}={}){
  const {canBook}=useStore();
  previewOnly=previewOnly||!canBook;
  const {services,blockedDates,user,backendError,dataMode}=useStore();
  const [params,setParams]=useSearchParams();
  const [id,setId]=useState('');
  const selected=services.find(s=>s.id===(id||params.get('book')));
  function close(){
    setId('');
    if(params.has('book'))setParams({},{replace:true,state:{filterEdit:true}});
  }
  return <section id="services" data-nav-section="/services" className="wrap services">
    <h2>Services</h2>
    {!services.length && <p role="status">{backendError?'Services unavailable. Retrying…':dataMode==='connecting'?'Loading services…':'No active services.'}</p>}
    <div className="service-grid">{services.map(presentation).map(s=><article key={s.id} className="service-card">
      <img loading="lazy" decoding="async" width="580" height="435" src={s.image} alt={s.name+' styling'}/>
      <div className="service-text"><h3>{s.name}</h3><p>{s.description}</p>
        <p>{price(s)}{!s.demo&&s.durationApproved===true&&s.durationMinutes>0?' · '+s.durationMinutes+' minutes':''}</p>
        <p>{!previewOnly&&s.bookable?'Check times for your date':'Appointments unavailable'}</p>
        <button className="button secondary" onClick={()=>setId(s.id)}
          aria-label={(!previewOnly&&s.bookable?'Book Now — ':'Explore ')+s.name}>
          {!previewOnly&&s.bookable?'Book Now':'Explore'}</button>
      </div>
    </article>)}</div>
    <p className="notice">{previewOnly?'Preview only. No appointments will be submitted or reserved.':'All requests are pending until the styling team confirms availability.'}
      {blockedDates.length>0 && ' Unavailable dates: '+blockedDates.map(d=>d.date).join(', ')}</p>
    {selected && createPortal(<Booking previewOnly={previewOnly||!selected.bookable} key={selected.id+user?.id} service={presentation(selected)} close={close}/>,document.body)}
  </section>
}
