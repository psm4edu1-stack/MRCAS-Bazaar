import { useEffect, useState } from 'react';
import { adminRequest } from '../services/apiClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const REQUEST_STATUSES = [
  'New',
  'Quoted',
  'Advance Paid',
  'In Making',
  'Ready',
  'Delivered',
  'Cancelled',
];

const nextStatus={'New':['Quoted','Cancelled'],'Quoted':['Advance Paid','In Making','Cancelled'],
  'Advance Paid':['In Making','Cancelled'],'In Making':['Ready','Cancelled'],'Ready':['Delivered','Cancelled']};

function PhotoViewer({reference}){
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
  async function view(){
    setBusy(true);setNotice('');
    try{
      const response=await adminRequest('/photos/admin/'+encodeURIComponent(reference),{rawResponse:true,cache:'no-store'});
      if(response.headers.get('content-type')!=='image/webp')throw Error('Photo unavailable.');
      setUrl(URL.createObjectURL(await response.blob()));
    }catch{setNotice('No reference photograph available.')}
    finally{setBusy(false)}
  }
  return <div>
    <button type="button" className="underline" disabled={busy} onClick={url?()=>setUrl(''):view}>
      {url?'Hide reference photograph':'View reference photograph'}
    </button>
    {url && <img className="max-w-full max-h-64 object-contain" src={url} alt="Design reference"/>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}

export default function CustomRequestsPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState([]);

  const isAccountsOnly = admin?.role === 'accounts_admin';

  useEffect(() => {
    adminRequest('/admin/custom-requests')
      .then((res) => setRequests(res.customRequests || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const updateRequest = async (reqItem, patch) => {
    try {
      const res = await adminRequest(`/admin/custom-requests/${reqItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setRequests((prev) => prev.map((r) => (r.id === reqItem.id ? res.customRequest : r)));
      showToast(`Updated ${reqItem.requestNumber}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if(admin.role==='marketing_admin')return <div className="space-y-4">
    <h1 className="text-2xl font-bold">Customer enquiries</h1>
    {requests.map(item=><section key={item.id} className="p-4 bg-white rounded-xl border">
      <p>{item.requestNumber} {item.categoryLabel} {item.status}</p>
      {item.status==='New'&&<><p>{item.whatsappNumber}</p>
        <button className="underline" onClick={()=>window.confirm('Cancel this new enquiry?')&&updateRequest(item,{status:'Cancelled'})}>Cancel enquiry</button></>}
    </section>)}
  </div>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Custom Order Requests</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          {isAccountsOnly
            ? 'Verify and track advance payments for custom student designs.'
            : 'Review requirements and budgets, record quotes and track progress.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="request-table w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Design Requirements</th>
                <th className="px-5 py-3">Quote (₹)</th>
                <th className="px-5 py-3">Advance (₹)</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((reqItem) => (
                <tr key={reqItem.id} className="align-top hover:bg-slate-50/70">
                  <td data-label="ID" className="px-5 py-3.5 font-mono font-semibold text-navy-950">
                    {reqItem.requestNumber}
                  </td>
                  <td data-label="Customer" className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{reqItem.customerName}</p>
                    <p className="text-xs text-slate-500">{reqItem.whatsappNumber}</p>
                    <p className="text-[11px] text-slate-400">
                      {reqItem.budget!=null && <>Budget &#8377;{reqItem.budget}<br/></>}Qty {reqItem.quantity} &bull; {reqItem.neededBy || 'Flexible'}
                    </p>
                  </td>
                  <td data-label="Design Requirements" className="px-5 py-3.5 max-w-xs space-y-1">
                    <p className="font-semibold text-navy-950 text-xs">{reqItem.categoryLabel}</p>
                    <p className="text-xs text-slate-600">{reqItem.details}</p>
                    {!isAccountsOnly && <PhotoViewer reference={reqItem.requestNumber}/>}
                    {reqItem.additionalNotes && (
                      <p className="text-[11px] text-slate-500">Note: {reqItem.additionalNotes}</p>
                    )}

                  </td>
                  <td data-label="Quote (₹)" className="px-5 py-3.5">
                    {isAccountsOnly ? (
                      <span>{reqItem.quotedPrice ? `₹${reqItem.quotedPrice}` : 'Pending'}</span>
                    ) : (
                      <input aria-label="Quote in rupees"
                        type="number"
                        min="0"
                        defaultValue={reqItem.quotedPrice ?? ''}
                        placeholder="Quote ₹"
                        onBlur={(e) => {
                          const val = e.target.value === '' ? null : Number(e.target.value);
                          if (val !== reqItem.quotedPrice) {
                            updateRequest(reqItem, { quotedPrice: val });
                          }
                        }}
                        className="w-24 px-2.5 py-1 text-xs border border-slate-200 rounded-lg"
                      />
                    )}
                  </td>
                  <td data-label="Advance (₹)" className="px-5 py-3.5">
                    <input aria-label="Advance in rupees"
                      type="number"
                      min="0"
                      defaultValue={reqItem.advancePaid ?? 0}
                      onBlur={(e) => {
                        const val = Number(e.target.value) || 0;
                        if (val !== Number(reqItem.advancePaid || 0)) {
                          updateRequest(reqItem, { advancePaid: val });
                        }
                      }}
                      className="w-24 px-2.5 py-1 text-xs border border-slate-200 rounded-lg"
                    />
                  </td>
                  <td data-label="Status" className="px-5 py-3.5 space-y-1.5">
                    <StatusBadge label={reqItem.status} />
                    {!isAccountsOnly && (
                      <select
                        aria-label={'Status for '+reqItem.requestNumber}
                        disabled={!nextStatus[reqItem.status]}
                        value={reqItem.status}
                        onChange={(e) => updateRequest(reqItem, { status: e.target.value })}
                        className="block w-full text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                      >
                        {REQUEST_STATUSES.filter(st=>st===reqItem.status || nextStatus[reqItem.status]?.includes(st)).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    )}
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
