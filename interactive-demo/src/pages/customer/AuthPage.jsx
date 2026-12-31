import {useState} from 'react';
import {Link,Navigate,useLocation} from 'react-router-dom';
import {Eye,EyeOff} from 'lucide-react';
import {useStore} from '../../context/StoreContext';
import {PREVIEW} from '../../config/constants';

export default function AuthPage({register=false}) {
  const [visible,setVisible]=useState(false);
  const [error,setError]=useState('');
  const state=null,busy=false,ready=false;
  const submit=e=>e.preventDefault();
  return <div className="mx-auto max-w-lg px-4 py-12 sm:py-20">
    <form className="bg-white rounded-2xl border border-sand shadow-panel p-6 sm:p-10 space-y-5" onSubmit={submit}>
      <p className="eyebrow">MRCAS Bazaar</p>
      <h1 className="font-semibold">{register?'Create an account':'Welcome back'}</h1>
      <p className="text-sm text-charcoal">{state?.message || 'Demonstration preview only. Sign-in, registration and password recovery are disabled.'}</p>
      <label className="market-label">Mobile number (+91)
        <input className="market-field" type="tel" readOnly value="" placeholder="10-digit mobile number" autoComplete="off"/>
      </label>
      <button type="button" disabled className="market-action w-full">Send OTP (disabled in demo)</button>
      <div><label htmlFor="password" className="market-label">Password</label>
        <div className="relative"><input id="password" className="market-field !pr-12" readOnly value="Example only"
          type={visible?'text':'password'} autoComplete="off" minLength={12} maxLength={128}/>
          <button type="button" className="absolute right-0 inset-y-0 px-3" onClick={()=>setVisible(!visible)}
            aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button>
        </div><p className="mt-2 text-xs">Example only. No credentials are collected.</p>
      </div>
      {register && ready && <label className="market-label">Confirm password
        <input className="market-field" autoComplete="new-password" type="password" required name="confirmation" minLength={12} maxLength={128}/>
      </label>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button disabled={busy||!ready} className="market-action w-full">{busy?'Please wait...':register?'Create account':'Sign in'}</button>
      <p className="text-center text-sm">{register?'Already registered? ':'New to MRCAS Bazaar? '}
        <Link state={state} onClick={()=>{setError('');setVisible(false)}} className="font-semibold underline underline-offset-4" to={register?'/login':'/register'}>{register?'Sign in':'Register'}</Link>
      </p>
    </form>
  </div>;
}
