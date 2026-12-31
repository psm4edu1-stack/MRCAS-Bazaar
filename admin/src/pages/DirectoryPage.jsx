import {useEffect,useState} from 'react';
import {adminRequest} from '../services/apiClient';
import {useAdminAuth} from '../context/AdminAuthContext';

const field='border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm';
const button='rounded-lg px-3 py-2 bg-navy-900 text-white text-sm disabled:opacity-50';
function Access({user={},roles,disabled}){
  const [role,setRole]=useState(user.role||'cs_admin');
  return <>
    <select className={field} aria-label="Department and role" name="role" disabled={disabled}
      value={role} onChange={e=>setRole(e.target.value)}>
      {Object.entries(roles).map(([id,m])=><option key={id} value={id}>{m.department} / {m.label}</option>)}
    </select>
    <select className={field} aria-label="Permissions" name="permissions" key={role}
      defaultValue={role!=='super_admin'&&(role!==user.role||user.viewOnly)?'view':'manage'} disabled={disabled||role==='super_admin'}>
      <option value="view">View only</option><option value="manage">Manage within role</option>
    </select>
    <p className="w-full text-xs text-slate-600">{roles[role]?.summary}</p>
  </>;
}
export default function DirectoryPage(){
  const {admin}=useAdminAuth();
  const [data,setData]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const load=()=>adminRequest('/admin/users').then(setData);
  useEffect(()=>{load().catch(e=>setMessage(e.message))},[]);
  async function send(path,method,body,form){
    if(busy)return;
    setBusy(true);
    try{
      await adminRequest('/admin/users'+path,{method,body:JSON.stringify(body)});
      form?.reset();
      await load();
      setMessage('Directory updated.');
    }catch(e){setMessage(e.message)}
    finally{setBusy(false)}
  }
  function submit(event,user){
    event.preventDefault();
    const form=event.currentTarget;
    const {permissions,...values}=Object.fromEntries(new FormData(form));
    if(values.role==='super_admin'&&!window.confirm('Grant full Super Admin access?'))return;
    send(user?'/'+user.id:'',user?'PATCH':'POST',{...values,viewOnly:permissions==='view'},user?null:form);
  }
  return <main className="space-y-5">
    <h1 className="text-2xl font-bold text-navy-950">Administrator directory</h1>
    <p role="status">{message}</p>
    {data&&<>
      <form className="rounded-xl border p-5 bg-white flex flex-wrap gap-3" onSubmit={e=>submit(e)}>
        <h2 className="font-bold w-full">Add administrator</h2>
        <input className={field} name="fullName" placeholder="Full name" required minLength={2}/>
        <input className={field} name="email" placeholder="College email" type="email" required/>
        {data.demo&&<input className={field} name="password" type="password" autoComplete="new-password" placeholder="Test password (12+)" required minLength={12}/>}
        <Access roles={data.roleMeta}/>
        <button className={button} disabled={busy}>{data.demo?'Create synthetic account':'Send setup email'}</button>
      </form>
      <a href="/audit-logs" className="underline">Administrator activity and audit history</a>
      {data.users.map(u=><form key={JSON.stringify(u)} className="rounded-xl border bg-white p-5 flex flex-wrap gap-3"
        onSubmit={e=>submit(e,u)}>
        <h2 className="w-full font-semibold">{u.fullName} &middot; {u.email}</h2>
        <Access roles={data.roleMeta} user={u} disabled={u.id===admin.id}/>
        {u.id===admin.id?<span>Current account</span>:<>
          <select className={field} name="status" aria-label="Account status" defaultValue={u.status}>
            {['active','suspended','inactive'].map(s=><option key={s}>{s}</option>)}
          </select>
          <button className={button} disabled={busy}>Save access</button>
          <button type="button" className={field} disabled={busy} onClick={()=>send('/'+u.id+'/REVOKED','POST',{})}>Revoke sessions</button>
          {!data.demo&&u.status==='active'&&<button type="button" className={field} disabled={busy}
            onClick={()=>send('/'+u.id+'/RECOVERY','POST',{})}>Send recovery email</button>}
        </>}
      </form>)}
    </>}
  </main>;
}
