import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../services/apiClient';
import { PREVIEW } from '../../config/constants';

export default function PasswordRecoveryPage({ confirm = false }) {
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (confirm && hash) {
      // Fragments are not sent to the server. Also remove the fragment from browser history.
      setToken(hash.slice(1));
      navigate(pathname, { replace: true });
    }
  }, [confirm, hash, navigate, pathname]);

  async function submit(event) {
    event.preventDefault();
    if (busy || PREVIEW) return;
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (confirm) {
      if (body.password !== body.confirmation) return setError('Passwords do not match.');
      body.token = token;
    }
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(confirm ? '/reset/confirm' : '/reset/request', {
        method: 'POST', headers: { 'X-MRCAS': 'shop' }, body: JSON.stringify(body),
      });
      form.reset();
      setToken('');
      setDone(result.message);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-lg px-4 py-12 sm:py-20">
    <section className="bg-white rounded-2xl border border-sand shadow-panel p-6 sm:p-10 space-y-5">
      <p className="eyebrow">MRCAS Bazaar</p>
      <h1 className="font-semibold">{confirm ? 'Choose a new password' : 'Forgot your password?'}</h1>
      {PREVIEW ? <p>Account recovery is disabled in preview.</p>
        : done ? <p role="status">{done}</p>
        : confirm && !/^[a-f0-9]{64}$/.test(token) ? <p role="alert">Open a valid password reset link.</p>
        : <form className="space-y-5" onSubmit={submit} method="post">
          {confirm ? <>
            <label className="market-label">New password (12 to 128 characters)
              <input required autoComplete="new-password" className="market-field" type="password" name="password" minLength={12} maxLength={128}/>
            </label>
            <label className="market-label">Confirm new password
              <input required autoComplete="new-password" className="market-field" type="password" name="confirmation" minLength={12} maxLength={128}/>
            </label>
          </> : <>
            <p className="text-sm">During testing, only the approved test inbox can receive a reset link.</p>
            <label className="market-label">Registered email address
              <input required className="market-field" autoComplete="email" type="email" name="email" maxLength={254}/>
            </label>
          </>}
          {error && <p role="alert">{error}</p>}
          <button className="market-action w-full" disabled={busy}>
            {busy ? 'Please wait...' : confirm ? 'Update password' : 'Request reset link'}
          </button>
        </form>}
      {confirm && !done && <p><Link className="underline" to="/forgot-password">Request a new link</Link></p>}
      <p><a className="underline" href="/login">Return to sign in</a></p>
    </section>
  </div>;
}
