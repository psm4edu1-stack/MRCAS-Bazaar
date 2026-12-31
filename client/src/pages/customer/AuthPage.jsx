import {useEffect, useState} from 'react';
import {Helmet} from 'react-helmet-async';
import {Link,Navigate,useLocation} from 'react-router-dom';
import {indianMobile,returnPath} from './phoneEntry.mjs';
import {useStore} from '../../context/StoreContext';
import {PREVIEW} from '../../config/constants';

// Preview builds already carry a static site-wide noindex directive.
const shellNoIndex = document.querySelector('meta[name="robots"]')?.content.includes('noindex');

// Reuse the shell's single description and restore it on public navigation.
export function PrivateMetadata({title, description}) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]');
    if (!meta) return;
    const previous = meta.content;
    meta.content = description;
    return () => { meta.content = previous; };
  }, [description]);
  return <Helmet>
    <title>{title + ' | MRCAS Bazaar'}</title>
    {!shellNoIndex && <meta name="robots" content="noindex, nofollow" />}
  </Helmet>;
}

export function Private({children}) {
  const {pathname} = useLocation();
  const [title, description] = ({
    cart: ['Your cart', 'Review items and delivery details for cash on delivery.'],
    checkout: ['Delivery details', 'Check your delivery details and preview the payable amount.'],
    account: ['Your account', 'Review your private account and activity.'],
    wishlist: ['Your wishlist', 'Review your saved items.'],
    'order-confirmation': ['Order details', 'Review your private order details.'],
  })[pathname.split('/')[1].toLowerCase()] || ['Account', 'Private customer area.'];
  return <>
    <PrivateMetadata title={title} description={description}/>
    <SessionGate>{children}</SessionGate>
  </>;
}

function SessionGate({children}) {
  const {ready,user,sessionError,reload}=useStore();
  const location=useLocation();
  if(!ready) return <p role="status" className="p-10">Checking your session...</p>;
  if(sessionError) return <p role="alert" className="p-10">{sessionError} <button onClick={reload} className="underline">Retry</button></p>;
  return user ? children : <Navigate to="/login" replace state={{
    from:location.pathname+location.search, message:'Sign in to access your personal account and saved items.',
  }}/>;
}

// Approved adapter must verify on the server and refresh the Express session
// through useShopper before resolving. Never return a token to this component.
export default function AuthPage({register=false}) {
  const {state}=useLocation();
  const {user,otpEnabled}=useStore();
  if(user) return <Navigate replace to={returnPath(state?.from)} state={{returnY:state?.returnY}}/>;
  return <MobileAuthEntry key={String(register)} register={register} state={state} otpEnabled={otpEnabled===true}/>;
}

function PhoneCode({authenticate}) {
  const [phone,setPhone]=useState('');
  const [step,setStep]=useState('request');
  const [ticket,setTicket]=useState('');
  const [wait,setWait]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!wait)return;
    const timer=setTimeout(()=>setWait(wait-1),1000);
    return ()=>clearTimeout(timer);
  },[wait]);
  async function send(event,resend=false){
    event.preventDefault();
    if(busy)return;
    const number=indianMobile(phone);
    if(!number)return setError('Enter a valid Indian mobile number.');
    setBusy(true);
    setError('');
    try{
      if(step==='request'||resend){
        await authenticate('otp/request',{phone:number});
        setWait(60);
        setStep('verify');
      }else{
        const fields=Object.fromEntries(new FormData(event.currentTarget));
        const result=await authenticate(step==='verify'?'otp/verify':'otp/complete',
          {...fields,phone:number,ticket,consent:fields.consent==='on'});
        if(result?.ticket){setTicket(result.ticket);setStep(result.step)}
      }
    }catch{
      if(ticket){setTicket('');setStep('request')}
      setError('Unable to verify. Check your details or request a fresh code after the countdown.');
    }finally{setBusy(false)}
  }
  return <form className="space-y-4" onSubmit={e=>send(e)}>
    <fieldset disabled={busy} className="space-y-4">
      <label className="market-label">Mobile number (+91)
        <input className="market-field" type="tel" autoComplete="tel-national" required readOnly={step!=='request'}
          value={phone} onChange={e=>setPhone(e.target.value)} placeholder="10-digit mobile number"/>
      </label>
      {step==='verify'&&<label className="market-label">Six-digit SMS code
        <input className="market-field tracking-widest" name="code" inputMode="numeric" autoComplete="one-time-code"
          required pattern="[0-9]{6}" maxLength={6} autoFocus/>
      </label>}
      {step==='link'&&<label className="market-label">Confirm your existing password to link this number
        <input className="market-field" type="password" name="password" autoComplete="current-password" required/>
      </label>}
      {step==='profile'&&<>
        <label className="market-label">Full name<input className="market-field" name="name" minLength={2} maxLength={100} required/></label>
        <label><input type="checkbox" required name="consent"/> I accept the <Link to="/policies">Bazaar policies</Link>.</label>
      </>}
      <button className="market-action w-full" disabled={step==='request'&&wait>0}>
        {busy?'Please wait…':step==='request'?(wait?'Wait '+wait+'s':'Send OTP'):'Verify & Continue'}
      </button>
      {step==='verify'&&<button type="button" disabled={wait>0} onClick={e=>send(e,true)}>{wait?'Resend in '+wait+'s':'Resend OTP'}</button>}
      {step!=='request'&&<button type="button" className="block underline" onClick={()=>{setTicket('');setStep('request');setError('')}}>Change mobile number</button>}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </form>;
}

function MobileAuthEntry({register,state,otpEnabled}) {
  const {authenticate,ready,sessionError,registrationClosed}=useStore();
  const [method,setMethod]=useState('password');
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const title=register?'Create an account':'Welcome back';
  const closed=register&&registrationClosed;

  async function submit(event){
    event.preventDefault();
    if(busy||closed||!ready||sessionError||PREVIEW)return;
    const form=event.currentTarget;
    const data=new FormData(form);
    const normalized=indianMobile(data.get('mobile'));
    if(!normalized)return setError('Enter a valid 10-digit Indian mobile number (+91).');
    const password=String(data.get('password')||'');
    if(password.length<12||password.length>128)return setError('Password must be 12 to 128 characters.');
    let payload={phone:normalized,password};
    if(register){
      const fullName=String(data.get('fullName')||'').trim();
      const confirmPassword=String(data.get('confirmPassword')||'');
      const consent=data.get('consent')==='on';
      if(fullName.length<2)return setError('Enter your full name.');
      if(password!==confirmPassword)return setError('Passwords do not match.');
      if(!consent)return setError('Please accept the marketplace policies to create an account.');
      payload={fullName,phone:normalized,password,confirmPassword,consent:true};
    }
    setBusy(true);setError('');
    try{await authenticate(register?'register':'login',payload)}
    catch(e){
      if(form.elements.password)form.elements.password.value='';
      if(form.elements.confirmPassword)form.elements.confirmPassword.value='';
      setError(e.status===429?'Too many attempts. Please wait 15 minutes and try again.':
        e.status===409?'This mobile number is already registered. Try signing in.':
        e.status===401?'Incorrect mobile number or password.':
        e.message||'Unable to sign in right now. Please retry.');
    }finally{setBusy(false)}
  }

  return <div className="mx-auto max-w-lg px-4 py-10">
    <PrivateMetadata title={title} description="Sign in or register with your Indian mobile number on MRCAS Bazaar."/>
    <div className="bg-white rounded-2xl border border-sand shadow-panel p-6 sm:p-10 space-y-5">
      <p className="eyebrow">MRCAS Bazaar</p>
      <h1 className="font-semibold text-midnight">{title}</h1>
      <p className="text-sm text-charcoal">{state?.message || 'Use your Indian mobile number (+91) to access your cart, wishlist and orders.'}</p>

      {!register && (
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-ivory p-1" role="tablist" aria-label="Sign-in method">
          <button type="button" role="tab" aria-selected={method==='password'}
            onClick={()=>{setMethod('password');setError('')}}
            className={`py-2 px-3 rounded-lg text-sm font-semibold ${method==='password'?'bg-midnight text-white':'text-midnight'}`}>
            Password
          </button>
          <button type="button" role="tab" aria-selected={method==='otp'} disabled={!otpEnabled}
            onClick={()=>{setMethod('otp');setError('')}}
            title={!otpEnabled?'SMS OTP provider is not configured yet':undefined}
            className={`py-2 px-3 rounded-lg text-sm font-semibold disabled:opacity-50 ${method==='otp'?'bg-midnight text-white':'text-midnight'}`}>
            OTP {!otpEnabled && '(Unavailable)'}
          </button>
        </div>
      )}

      {PREVIEW ? <p role="status" className="text-sm">Account sign-in is disabled in read-only preview.</p>
        : closed ? <p role="status">Registration is currently closed. You can still <Link to="/shop" className="underline">browse the shop</Link>.</p>
        : method==='otp'&&otpEnabled ? <PhoneCode authenticate={authenticate}/>
        : <form onSubmit={submit} noValidate><fieldset className="space-y-4 min-w-0" disabled={busy||!ready||!!sessionError}>
            {register && (
              <label className="market-label">Full name
                <input name="fullName" className="market-field" type="text" autoComplete="name" required minLength={2} maxLength={100} placeholder="Your full name"/>
              </label>
            )}
            <label className="market-label">Mobile number (+91)
              <div className="flex items-stretch gap-2">
                <span className="inline-flex items-center px-3 rounded-lg border border-sand bg-ivory text-sm font-semibold text-midnight">+91</span>
                <input name="mobile" className="market-field flex-1" type="tel" inputMode="numeric" autoComplete="tel-national"
                  required maxLength={14} placeholder="10-digit mobile number"/>
              </div>
            </label>
            <label className="market-label">Password
              <div className="relative">
                <input name="password" className="market-field pr-16" type={showPassword?'text':'password'}
                  autoComplete={register?'new-password':'current-password'} required minLength={12} maxLength={128}
                  placeholder="12 to 128 characters"/>
                <button type="button" onClick={()=>setShowPassword(v=>!v)}
                  aria-label={showPassword?'Hide password':'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-midnight underline px-2 py-1">
                  {showPassword?'Hide':'Show'}
                </button>
              </div>
            </label>
            {register && (
              <>
                <label className="market-label">Confirm password
                  <input name="confirmPassword" className="market-field" type={showPassword?'text':'password'}
                    autoComplete="new-password" required minLength={12} maxLength={128} placeholder="Re-enter password"/>
                </label>
                <label className="flex items-start gap-2 text-sm text-charcoal">
                  <input type="checkbox" name="consent" required className="mt-1"/>
                  <span>I agree to the <Link to="/policies" className="underline text-midnight">MRCAS Bazaar policies</Link>.</span>
                </label>
              </>
            )}
            {!otpEnabled && (
              <p className="text-xs text-charcoal">SMS OTP verification is not configured yet. Sign in using your mobile number and password.</p>
            )}
            {!register && <Link className="inline-block text-sm underline text-midnight" to="/forgot-password">Forgot password?</Link>}
            <button type="submit" className="market-action w-full">{busy?'Please wait…':register?'Create account':'Sign in'}</button>
          </fieldset></form>}

      {(error||sessionError)&&<p role="alert" className="text-sm text-rose-700 font-medium">{error||sessionError}</p>}
      <p className="text-center text-sm text-charcoal">
        {register?'Already registered? ':'New to MRCAS Bazaar? '}
        <Link className="font-semibold underline text-midnight" to={register?'/login':'/register'} state={state}>
          {register?'Sign in':'Register'}
        </Link>
      </p>
    </div>
  </div>;
}
