import {useEffect, useState} from 'react';
import {Helmet} from 'react-helmet-async';
import {Link,Navigate,useLocation} from 'react-router-dom';
import {Eye,EyeOff} from 'lucide-react';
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

export default function AuthPage({register=false}) {
  const {authenticate,user,ready}=useStore();
  const {state}=useLocation();
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if(PREVIEW) return <p className="p-12">Accounts are disabled in read-only preview. <Link to="/shop" className="underline">Browse the shop</Link></p>;
  if(user && !busy) return <Navigate replace to="/account"/>;
  async function submit(e) {
    e.preventDefault();
    if(busy) return;
    const values=new FormData(e.currentTarget);
    if(register && values.get('password')!==values.get('confirmation'))return setError('Passwords do not match.');
    setBusy(true);setError('');
    try {await authenticate(register?'register':'login',values.get('email'),values.get('password'))}
    catch(err){setBusy(false);setError(err.message)}
  }
  return <div className="mx-auto max-w-lg px-4 py-12 sm:py-20">
    <PrivateMetadata title={register ? 'Create an account' : 'Sign in'}
      description={register ? 'Register to save items and manage your account.' : 'Sign in to manage your cart and saved items.'}/>
    <form className="bg-white rounded-2xl border border-sand shadow-panel p-6 sm:p-10 space-y-5" onSubmit={submit}>
      <p className="eyebrow">MRCAS Bazaar</p>
      <h1 className="font-semibold">{register?'Create an account':'Welcome back'}</h1>
      <p className="text-sm text-charcoal">{state?.message || 'Keep your favourite creations, cart and service requests together.'}</p>
      <label className="market-label">Email address<input className="market-field" type="email" name="email" required autoComplete="email" maxLength={254}/></label>
      <div><label htmlFor="password" className="market-label">Password</label>
        <div className="relative"><input id="password" className="market-field !pr-12" name="password" required
          type={visible?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={12} maxLength={128}/>
          <button type="button" className="absolute right-0 inset-y-0 px-3 focus-visible:ring-2 focus-visible:ring-midnight" onClick={()=>setVisible(!visible)}
            aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button>
        </div><p className="mt-2 text-xs">Use at least 12 characters.</p>
      </div>
      {register && ready && <label className="market-label">Confirm password
        <input className="market-field" autoComplete="new-password" type="password" required name="confirmation" minLength={12} maxLength={128}/>
      </label>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button disabled={busy||!ready} className="market-action w-full">{busy?'Please wait...':register?'Create account':'Sign in'}</button>
      {!register && ready && <p className="text-center text-sm"><Link to="/forgot-password" className="underline">Forgot password?</Link></p>}
      <p className="text-center text-sm">{register?'Already registered? ':'New to MRCAS Bazaar? '}
        <Link state={state} onClick={()=>{setError('');setVisible(false)}} className="font-semibold underline underline-offset-4" to={register?'/login':'/register'}>{register?'Sign in':'Register'}</Link>
      </p>
    </form>
  </div>;
}
