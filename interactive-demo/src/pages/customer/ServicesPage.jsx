import {useEffect,useRef,useState} from 'react';
import {X,CheckCircle2,ArrowRight} from 'lucide-react';
import {createPortal} from 'react-dom';
import {useNavigate,useSearchParams} from 'react-router-dom';
import SmartImage from '../../components/common/SmartImage';
import {useStore} from '../../context/StoreContext';
import {formatINR} from '../../utils/formatters';

const price=s=>[s.demo||s.startingPrice==null?'Price pending approval':'From '+formatINR(s.startingPrice),!s.demo&&s.durationMinutes?s.durationMinutes+' minutes':'Duration pending approval'].join(' · ');

function Booking({service,close}) {
  const {blockedDates}=useStore();
  const dialog=useRef(null), title=useRef(null), lock=useRef(false);
  const [step,setStep]=useState(1),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[receipt,setReceipt]=useState(null);
  const [form,setForm]=useState({customerName:'Example Student',phone:'0000000000',email:'student@example.invalid',eventDate:'',timeSlot:'',notes:'Example only'});
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{title.current.focus();dialog.current.scrollTop=0},[step]);
  function field(name,label,type='text',props={}) {
    return <label className="market-label">{label}
      <input className="market-field" type={type} required value={form[name]} {...props} autoComplete="off" readOnly={!["date","time"].includes(type)}
        onChange={e=>setForm({...form,[name]:e.target.value})}/>
    </label>;
  }
  async function submit(event) {
    event.preventDefault();
    if(lock.current)return;
    setError('');
    if(step===2){
      if(form.customerName.trim().length<2)return setError('Please enter your full name.');
      if(blockedDates.some(d=>d.date===form.eventDate))return setError('This date is unavailable. Choose another day.');
      if(Date.parse(form.eventDate+'T'+form.timeSlot+':00+05:30')<=Date.now())return setError('Choose a future time in India.');
    }
    if(step<3){setStep(step+1);return}
    setReceipt(true);setStep(4);
  }
  return <dialog ref={dialog} aria-labelledby="booking-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}
    className="m-auto max-h-[90dvh] w-[min(94vw,36rem)] rounded-2xl bg-white text-midnight shadow-panel backdrop:bg-midnight/60">
    <div className="p-5 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{receipt?'Preview only':'Step '+step+' of 3'}</p>
        <button disabled={busy} className="p-2 rounded-full hover:bg-ivory" aria-label="Close booking" onClick={close}><X/></button>
      </div>
      <h2 id="booking-title" className="font-semibold mt-2 mb-5" tabIndex={-1} ref={title}>
        {[service.name,'Sample details · illustrative availability','Review your booking','Booking preview'][step-1]}
      </h2>
      {receipt?<div className="space-y-4">
        <CheckCircle2 className="text-emerald-700" size={32}/>
        <p role="status">Booking demonstration completed. No actual appointment has been created.</p>
        <button className="market-action" onClick={close}>Done</button>
      </div>:<form onSubmit={submit} className="space-y-5">
        {step===1 && <>
          <SmartImage src={service.banner || service.image} alt={service.name} className="w-full h-44 object-contain rounded-xl bg-ivory"/>
          <p>{service.description}</p><strong>{price(service)}</strong>
          <p className="text-sm">Illustrative availability only. Use the sample details to preview a campus appointment.</p>
        </>}
        {step===2 && <div className="grid gap-4 sm:grid-cols-2">
          {field('customerName','Full name','text',{autoComplete:'name',minLength:2,maxLength:100})}
          {field('phone','Contact number','tel',{autoComplete:'tel',pattern:'(\\+91)?[6-9][0-9]{9}',title:'Indian mobile number, 10 digits with optional +91'})}
          <div className="sm:col-span-2">{field('email','Email address','email',{autoComplete:'email',maxLength:254})}</div>
          {field('eventDate','Preferred date','date',{min:today})}
          {field('timeSlot','Preferred time (IST)','time')}
          <label className="market-label sm:col-span-2">Additional requirements (optional)
            <textarea readOnly className="market-field" rows={3} maxLength={1000} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/>
          </label>
        </div>}
        {step===3 && <dl className="divide-y divide-sand">
          {[['Service',service.name],['Price',price(service)],['Name',form.customerName],['Phone',form.phone],['Email',form.email],
            ['Date',form.eventDate],['Time',form.timeSlot+' IST'],['Requirements',form.notes||'None']].map(([key,value])=>
            <div key={key} className="grid grid-cols-[35%_1fr] gap-2 py-2 text-sm"><dt>{key}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>)}
        </dl>}
        {error && <p role="alert" className="text-red-800 text-sm">{error}</p>}
        <div className="flex justify-end items-center gap-5 border-t border-sand pt-4">
          {step>1 && <button type="button" disabled={busy} onClick={()=>{setStep(step-1);setError('')}}>Back</button>}
          <button type="submit" className="market-action" disabled={busy}>{busy?'Saving...':step===3?'Preview Booking':'Continue'}<ArrowRight size={16}/></button>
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
    description:service.demo?art.description:service.description};
}
export default function ServicesPage(){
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
      <div className="service-text"><h3>{s.name}</h3><p>{s.description}</p><p>{price(s)}</p>
        <button className="button secondary" onClick={()=>setId(s.id)}>Request appointment</button>
      </div>
    </article>)}</div>
    <p className="notice">Preview only. No appointments will be reserved.
      {blockedDates.length>0 && ' Unavailable dates: '+blockedDates.map(d=>d.date).join(', ')}</p>
    {selected && createPortal(<Booking key={selected.id+user?.id} service={presentation(selected)} close={close}/>,document.body)}
  </section>
}
