import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { orderCsv } from './orderCsv.mjs';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

export function CustomersPage() {
  const {admin}=useAdminAuth();
  const [data, setData] = useState(null);
  const [page,setPage]=useState(1);

  const [failure,setFailure]=useState('');
  useEffect(() => {
    let active=true;
    setData(null);
    setFailure('');
    adminRequest('/admin/customers?page='+page)
      .then((res) => {if(active)setData(res)})
      .catch((err) => {if(active)setFailure(err.message || 'Data unavailable.')});
    return ()=>{active=false};
  }, [page]);

  if(failure)return <p role="alert">{failure}</p>;
  if (!data) return <div className="py-10 text-sm text-slate-500">Loading customers...</div>;

  if (!data.anonymised && !['super_admin','accounts_admin','cdft_admin'].includes(admin?.role)) return <p role="alert">Aggregate statistics unavailable.</p>;
  if (data.anonymised) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Anonymised Customer Statistics</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Only aggregate counts are shown.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Unique Customers</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.uniqueCustomers}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Repeat Customers</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.repeatCustomers}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <span className="text-xs text-slate-500">Delivery orders</span>
            <p className="text-2xl font-bold text-navy-950 mt-1">{data.stats.deliveryOrders}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Customer Directory</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          {data.registered?'Registered accounts by order volume. Cancelled and guest orders are excluded.':'Historical orders grouped by contact.'}
        </p>
      </div>
      {data.registered && (data.hasNext||page>1) && <nav aria-label="Customer pages" className="flex gap-4 text-sm">
        <button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>
        <span>Page {page}</span>
        <button disabled={!data.hasNext} onClick={()=>setPage(page+1)}>Next</button>
      </nav>}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Gross order value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.customers.map((c,index) => (
                <tr key={index}>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">
                    {c.name?.slice(0,1)}***
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs">***{String(c.phone||'').slice(-4)}</td>
                  <td className="px-5 py-3.5">{c.ordersCount}</td>
                  <td className="px-5 py-3.5 font-semibold">{c.totalSpent==null?'Restricted':formatINR(c.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportsPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [report, setReport] = useState(null);

  const [failure,setFailure]=useState('');
  useEffect(() => {
    adminRequest('/admin/reports')
      .then((res) => setReport(res))
      .catch((err) => setFailure(err.message || 'Data unavailable.'));
  }, []);

  const financial=report?.canSeeFinancials && ['super_admin','accounts_admin'].includes(admin?.role);
  const exportCsv = async () => {
    try {
      const {orders} = await adminRequest('/admin/orders',{cache:'no-store'});
      const blob = new Blob([orderCsv(orders)],{type:'text/csv;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mrcas-bazaar-financial-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Financial CSV downloaded');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if(failure)return <p role="alert">{failure}</p>;
  if (!report) return <div className="py-10 text-sm text-slate-500">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {financial
              ? 'Order totals include shipping. Category values exclude shipping and use the current catalogue grouping.'
              : 'Operational volume & category metrics (revenue figures restricted to Accounts & Super Admin).'}
          </p>
        </div>
        {['super_admin', 'accounts_admin'].includes(admin?.role) && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export Orders CSV
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs text-slate-500">Total Orders</span>
          <p className="text-2xl font-bold text-navy-950 mt-1">{report.summary.totalOrders}</p>
        </div>
        {financial && (
          <>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <span className="text-xs text-slate-500">Gross order value</span>
              <p className="text-2xl font-bold text-navy-950 mt-1">
                {formatINR(report.summary.grossRevenue)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <span className="text-xs text-slate-500">{report.source==='cod'?'COD collected':'Paid value'}</span>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatINR(report.summary.collectedRevenue)}
              </p>
            </div>
          </>
        )}
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <span className="text-xs text-slate-500">Service Bookings</span>
          <p className="text-2xl font-bold text-navy-950 mt-1">
            {report.summary.serviceBookingsCount}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Listings</th>
                <th className="px-5 py-3">Units Sold</th>
                {financial && <th className="px-5 py-3">Order value</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.byCategory.map((row) => (
                <tr key={row.category}>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">{row.category}</td>
                  <td className="px-5 py-3.5">{row.prodCount}</td>
                  <td className="px-5 py-3.5">{row.unitsSold}</td>
                  {financial && (
                    <td className="px-5 py-3.5 font-semibold">{formatINR(row.revenue)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function UsersRolesPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  useEffect(() => {
    adminRequest('/admin/users')
      .then((res) => setUsers(res.users || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const lastSuper=user=>user.role==='super_admin' && user.isActive &&
    users.filter(u=>u.role==='super_admin' && u.isActive).length<=1;
  const updateUser = async (user, patch) => {
    if(lastSuper(user) || !window.confirm('Change access for '+user.fullName+'?'))return;
    try {
      const res = await adminRequest(`/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      showToast(`Updated ${user.email}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Users &amp; Role Governance</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Only Super Admin (Computer Science) can create administrator accounts, assign roles, or
          deactivate access.
        </p>
      </div>

      <fieldset disabled className="min-w-0 bg-white border rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <legend>Invitation preview</legend>
        <p className="sm:col-span-2">Invitations are unavailable. Institutional email verification and Super Admin approval are required before assignment and activation.</p>
        {['Full name','Institutional email','Department'].map(label=><label key={label}>{label}<input className="w-full border rounded-xl p-2"/></label>)}
        <label>Requested role
        <select className="w-full border rounded-xl p-2">
          <option value="super_admin">Super Admin (CS)</option>
          <option value="cdft_admin">CDFT Admin</option>
          <option value="viscom_admin">VisCom Admin</option>
          <option value="marketing_admin">Marketing Admin</option>
          <option value="accounts_admin">Accounts Admin</option>
        </select></label>
      </fieldset>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Administrator</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Assigned Role</th>
                <th className="px-5 py-3 text-right">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-navy-950">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">{u.department}</td>
                  <td className="px-5 py-3.5">
                    <select
                      aria-label={"Assigned role for "+u.fullName} value={u.role}
                      disabled={u.id === admin?.id || lastSuper(u)}
                      onChange={(e) => updateUser(u, { role: e.target.value })}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white disabled:opacity-60"
                    >
                      <option value="super_admin">Super Admin</option>
                      <option value="cdft_admin">CDFT Admin</option>
                      <option value="viscom_admin">VisCom Admin</option>
                      <option value="marketing_admin">Marketing Admin</option>
                      <option value="accounts_admin">Accounts Admin</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      disabled={u.id === admin?.id || lastSuper(u)}
                      onClick={() => updateUser(u, { isActive: !u.isActive })}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border disabled:opacity-50 ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const pinList=value=>value.split(/[,\s]+/).filter(Boolean);
export function SettingsAdminPage() {
  const [state,setState]=useState({approved:false,active:false});
  const [dirty,setDirty]=useState(false);
  async function toggle(){
    setBusy(true);setMessage('');
    try{
      const {active}=await adminRequest('/admin/settings/delivery/availability',{
        method:'PATCH',body:JSON.stringify({active:!state.active})});
      setState({...state,active});
      setMessage(active?'Delivery enabled for the approved settings. Checkout requires separate approval.':'Delivery disabled.');
    }catch{setMessage('Unable to change availability. Reload and check delivery approval.')}
    finally{setBusy(false)}
  }
  const [form,setForm]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    let current=true;
    adminRequest('/admin/settings/delivery').then(({draft,active,approved})=>{
      if(current)setState({active:!!active,approved:!!approved});
      if(current)setForm({tamilNadu:draft?.rates?String(draft.rates.tamilNadu/100):'',
        restOfIndia:draft?.rates?String(draft.rates.restOfIndia/100):'',eligible:draft?.eligible.join(', ')??'',excluded:draft?.excluded.join(', ')??'',
        areas:draft?.areas??'',exclusions:draft?.exclusions??''});
    }).catch(()=>{if(current)setMessage('Delivery settings unavailable. Orders remain closed.')});
    return ()=>{current=false};
  },[]);
  async function save(event){
    event.preventDefault();
    if(busy)return;
    const eligible=pinList(form.eligible),excluded=pinList(form.excluded);
    const all=[...eligible,...excluded];
    if(all.some(pin=>!/^[1-9]\d{5}$/.test(pin))||new Set(all).size!==all.length){
      setMessage('Enter unique six-digit PIN codes. Remove duplicates and overlaps.');return;
    }
    if(!eligible.length){setMessage('Enter at least one eligible PIN for review.');return;}
    const rates={};
    for(const key of ['tamilNadu','restOfIndia']){
      const amount=form[key];
      const paise=Math.round(Number(amount)*100);
      if(!/^\d+(?:\.\d{1,2})?$/.test(amount)||!Number.isSafeInteger(paise)||paise<=0){
        setMessage('Enter both positive delivery fees in rupees with up to two decimals.');return;
      }
      rates[key]=paise;
    }
    if(state.active&&!window.confirm('Saving a draft will disable delivery. Continue?'))return;
    setBusy(true);setMessage('');
    try{
      await adminRequest('/admin/settings/delivery',{method:'PUT',body:JSON.stringify({
        tariff:'india-flat-v1',rates,feePaise:null,eligible,excluded,areas:form.areas,exclusions:form.exclusions})});
      setState({active:false,approved:false});setDirty(false);
      setMessage('Draft saved. Orders remain closed.');
    }catch{setMessage('Draft could not be saved. Check the settings and try again.')}
    finally{setBusy(false)}
  }
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold text-navy-950">Store settings</h1>
    <div className="rounded-2xl border bg-white p-5 space-y-3">
      <h2 className="font-semibold">Home delivery &middot; Cash on Delivery</h2>
      <p>Set domestic shipping fees per order. Rates require separate approval. Styling bookings are exempt.</p>
      <p>Delivery {state.active?'active':'inactive'} · {state.approved?'Approved configuration':'Awaiting approval'}</p>
      <button type="button" className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={busy||(!state.active&&(!state.approved||dirty))} onClick={toggle}>
        {state.active?'Deactivate delivery':'Activate approved delivery'}
      </button>
      {form && <form onSubmit={save} onChange={()=>setDirty(true)}>
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <legend className="font-semibold mb-2">Delivery draft</legend>
          {[['tamilNadu','Tamil Nadu fee (INR)'],['restOfIndia','Rest of India fee (INR)']].map(([key,label])=>
            <label className="grid gap-1 text-sm" key={key}>{label}
              <input type="number" min="0.01" step="0.01" required className="rounded-lg border p-2"
                value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/>
            </label>)}
          <p className="sm:col-span-2 text-sm">Separate eligible PINs with commas or spaces. Enter one area per line. Saving disables delivery until separate review of the state rates and coverage.</p>
          {[['areas','Delivery areas'],['eligible','Eligible PIN codes'],['excluded','Excluded PIN codes'],['exclusions','Other exclusions']].map(([key,label])=>
            <label key={key} className="grid gap-1 text-sm">{label}
              <textarea className="rounded-lg border p-2" rows={2} maxLength={['areas','exclusions'].includes(key)?2000:80000}
                  value={form[key]} onChange={e=>{setForm({...form,[key]:e.target.value});setMessage('')}}/>
            </label>)}
          <button className="rounded-lg bg-slate-900 text-white px-4 py-2 self-end">{busy?'Saving…':'Save delivery draft'}</button>
        </fieldset>
      </form>}
      <p role="status">{message}</p>
      <p>Ordering and WhatsApp contact remain closed pending approval.</p>
    </div>
  </section>;
}

export function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);

  const [failure,setFailure]=useState('');
  useEffect(() => {
    adminRequest('/admin/audit-logs')
      .then((res) => setLogs(res.auditLogs || []))
      .catch((err) => setFailure(err.message || 'Data unavailable.'));
  }, []);

  if(failure)return <p role="alert">{failure}</p>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Security Audit Logs</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Latest recorded events. The hosted view shows up to 100 catalogue audit entries.
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3">Actor</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium text-navy-950 block">{log.adminEmail}</span>
                    <span className="text-[11px] text-slate-400">{log.adminRole}</span>
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-navy-800">{log.action}</td>
                  <td className="px-5 py-3 text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
