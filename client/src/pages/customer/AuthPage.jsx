import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabaseClient';

export default function AuthPage({ mode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const signup = mode === 'signup';
  const reset = mode === 'forgot';
  const change = mode === 'reset';
  const title = signup ? 'Create an account' : reset ? 'Forgot password' : change ? 'Set a new password' : 'Log in';
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = form.get('email')?.trim();
    const password = form.get('password');
    setError('');
    setNotice('');
    if ((signup || change) && password !== form.get('confirm')) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const result = signup ? await supabase.auth.signUp({
        email, password, options:{ data:{ full_name:form.get('name').trim(), mobile:form.get('mobile').trim() } },
      }) : reset ? await supabase.auth.resetPasswordForEmail(email,{redirectTo:locationOrigin() + '/reset-password'})
        : change ? await supabase.auth.updateUser({password}) : await supabase.auth.signInWithPassword({email,password});
      if (result.error) throw result.error;
      if (reset) return setNotice('If an account exists, check your email for a reset link.');
      if (signup && !result.data.session) return setNotice('Check your email to confirm your account.');
      const from = location.state?.from;
      navigate(change ? '/account' : from?.startsWith('/') && !from.startsWith('//') ? from : '/shop', {replace:true});
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const input = 'mt-1 block w-full rounded-xl border border-sand px-3 py-2';
  return <section className="mx-auto max-w-md px-5 py-12">
    <h1 className="text-4xl font-semibold">{title}</h1>
    {location.state?.restricted && <p className="mt-2">Please log in to continue.</p>}
    {!supabase && <p role="status" className="mt-3">Customer authentication is not configured.</p>}
    <form onSubmit={submit} className="mt-6 space-y-4">
      <fieldset disabled={!supabase || busy} className="space-y-4">
        {signup && <label className="block">Full name<input className={input} name="name" autoComplete="name" required maxLength={120} /></label>}
        {!change && <label className="block">Email address<input className={input} name="email" type="email" autoComplete="email" required /></label>}
        {signup && <label className="block">Mobile number<input className={input} name="mobile" type="tel" autoComplete="tel" pattern="[+]?[0-9]{10,15}" required /></label>}
        {!reset && <>
          <label className="block">Password<input className={input} name="password" type={visible ? 'text' : 'password'} autoComplete={signup || change ? 'new-password' : 'current-password'} minLength={signup || change ? 8 : undefined} required /></label>
          <button type="button" className="text-sm underline" onClick={() => setVisible(v => !v)}>{visible ? 'Hide' : 'Show'} password</button>
        </>}
        {(signup || change) && <label className="block">Confirm password<input className={input} name="confirm" type={visible ? 'text' : 'password'} autoComplete="new-password" required /></label>}
        <button className="brand-button primary w-full">{busy ? 'Please wait…' : reset ? 'Send reset link' : title}</button>
      </fieldset>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </form>
    <div className="mt-5 flex justify-between gap-3 text-sm underline decoration-gold">
      <Link to={mode === 'login' ? '/signup' : '/login'} state={location.state}>{mode === 'login' ? 'Create account' : 'Log in'}</Link>
      {mode === 'login' && <Link to="/forgot-password">Forgot password?</Link>}
    </div>
  </section>;
}

function locationOrigin() { return window.location.origin; }
