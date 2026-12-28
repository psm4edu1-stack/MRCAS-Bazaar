import {useState,useRef,useEffect} from 'react';
import ReferencePhoto,{photosEnabled,uploadPhoto} from './ReferencePhoto';
import {Link} from 'react-router-dom';
import {useStore} from '../../context/StoreContext';
import {formatINR} from '../../utils/formatters';

export default function CustomOrderPage({preview=false}){
  const {user}=useStore();
  return <RequestForm key={user?.id||'preview'} preview={preview}/>;
}

function RequestForm({preview}){
  const {categories,products,user,submitCustomRequest,canRequest}=useStore();
  const available=categories.filter(c=>products.some(p=>p.categorySlug===c.slug && p.status==='active' && p.type!=='service'));
  const [form,setForm]=useState(()=>({
    id:crypto.randomUUID(),customerName:preview?'Sample Student':user?.name||'',
    whatsappNumber:preview?'9000000000':user?.phone||'',quantity:1,categoryLabel:'',
    neededBy:'',budget:'',details:preview?'Sample design with embroidered initials.':''
  }));
  const [review,setReview]=useState(false);
  const [receipt,setReceipt]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const local=!preview && !!user && canRequest;
  const [photo,setPhoto]=useState(null);
  const [enabled,setEnabled]=useState(false);
  const [progress,setProgress]=useState(null);
  useEffect(()=>{
    let active=true;
    if(local)photosEnabled().then(ok=>{if(active)setEnabled(ok)});
    return ()=>{active=false};
  },[local]);
  const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  const bind=name=>({name,required:true,className:'market-field',value:form[name],
    onChange:e=>{setError('');setForm({...form,[name]:e.target.value})}});
  async function next(e){
    e.preventDefault();
    if(lock.current)return;
    if(form.customerName.trim().length<2 || form.details.trim().length<10)return setError('Enter your name and at least 10 characters describing the design.');
    if(form.neededBy<=today())return setError('Choose a future date.');
    if(!available.some(c=>c.name===form.categoryLabel))return setError('Choose an available category.');
    if(!review){setError('');setReview(true);return}
    if(!local)return;
    lock.current=true;setBusy(true);
    try{
      const result=await submitCustomRequest({...form,quantity:Number(form.quantity),budget:Number(form.budget)});
      if(!result?.requestNumber)throw Error('Request not confirmed. Check My Custom Requests.');
      if(photo){
        setProgress(0);
        try{await uploadPhoto(result.requestNumber,photo,setProgress)}
        catch(err){setError('Request saved without confirmed photo. '+err.message)}
        setProgress(null);setPhoto(null);
      }
      setReceipt(result.requestNumber);
    }catch(err){setError(err.message)}
    finally{setBusy(false);lock.current=false}
  }
  return <div className="customer-space">
    <h1>Custom Orders</h1>
    <p role="note">{local?'Saving a design request does not place an order.':'Preview only. Use sample details. No request will be sent or saved.'}</p>
    {receipt?<section role="status"><h2>Design request saved</h2><p>{receipt}</p>{error && <p role="alert">{error}</p>}<Link to="/account">My Custom Requests</Link></section>:
    <form onSubmit={next}>
      <section><h2>{review?'Review your request':'Describe your design'}</h2>
      {!review?<div className="request-grid">
        <label>Customer name<input {...bind('customerName')} minLength={2} maxLength={100} autoComplete="off"/></label>
        <label>Mobile number<input {...bind('whatsappNumber')} type="tel" pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" autoComplete="off"/></label>
        <label>Product category<select {...bind('categoryLabel')}><option value="">Choose a category</option>
          {available.map(c=><option key={c.id}>{c.name}</option>)}</select></label>
        <label>Quantity<input {...bind('quantity')} type="number" min="1" max="100" step="1"/></label>
        <label className="wide">Customisation details<textarea {...bind('details')} rows="4" minLength={10} maxLength={1500}/></label>
        <label>Required date<input {...bind('neededBy')} type="date" min={today()}/></label>
        <label>Expected budget (&#8377;)<input {...bind('budget')} type="number" min="0.01" step="0.01"/></label>
        {local && enabled?<ReferencePhoto file={photo} onFile={setPhoto}/>:
          <p className="wide">Reference photo uploads are unavailable. Describe the materials, colours and size instead.</p>}
      </div>:<dl>{[['Name',form.customerName],['Phone',form.whatsappNumber],['Category',form.categoryLabel],
        ['Quantity',form.quantity],['Design',form.details],['Required date',form.neededBy],['Budget',formatINR(Number(form.budget))]]
        .map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {review && photo && <ReferencePhoto review file={photo}/>}
      {progress!==null && <progress aria-label="Photo upload" value={progress} max={100}/>}
      {error && <p role="alert">{error}</p>}
      <div className="customer-heading">
        {review && <button type="button" disabled={busy} onClick={()=>{setReview(false);setError('')}}>Edit request</button>}
        {(!review||local) && <button className="market-action" disabled={busy}>{busy?'Saving...':review?'Save request':'Review request'}</button>}
        {review && !local && <Link to="/shop">Finish preview</Link>}
      </div></section>
    </form>}
    {!preview && !user && <Link to="/login" state={{from:'/custom-order'}}>Sign in to view your requests</Link>}
  </div>;
}
