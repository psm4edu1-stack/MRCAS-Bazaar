import {useEffect,useState} from 'react';
import {adminRequest,setStoredToken} from '../services/apiClient';

export default function ResetPassword(){
  const [token,setToken]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('token_hash'));
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{window.history.replaceState(null,'',location.pathname)},[]);
  async function submit(e){
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    const password=fields.get('password');
    if(password!==fields.get('confirm')||password.trim().length<12){
      setMessage('Use at least 12 characters and enter the same password twice.');
      return;
    }
    setBusy(true);
    try{
      await adminRequest('/admin/auth/reset-password',{method:'POST',body:JSON.stringify({token_hash:token,password})});
      setStoredToken('');
      setMessage('Password updated. Sign in again.');
    }catch{
      setMessage('Unable to confirm the update. Try signing in or request a new reset link.');
    }finally{setToken(null);setBusy(false)}
  }
  return <main className="max-w-md mx-auto p-6 space-y-6">
    <h1 className="text-2xl font-bold">Reset administrator password</h1>
    {token?<form onSubmit={submit} className="space-y-4">
      <p>Use 12 to 128 characters.</p>
      {['password','confirm'].map(name=><label key={name} className="block">
        {name==='password'?'New password':'Confirm password'}
        <input className="block w-full border rounded p-3" type="password" name={name} autoComplete="new-password" required minLength={12} maxLength={128}/>
      </label>)}
      <button disabled={busy} className="bg-navy-900 text-white p-3 rounded">{busy?'Updating…':'Update password'}</button>
    </form>:null}
    <p role="status">{message||(!token?'Open the link in your reset email.':'')}</p>
    <a href="/login" className="underline">Return to sign in</a>
  </main>;
}
