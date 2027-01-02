import { useEffect, useState } from 'react';
import { CalendarX2, Trash2 } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import ManagementDialog from '../components/ManagementDialog';
import {formatServiceAddress} from '../../../server/src/shared/serviceAddress.mjs';

const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

export default function BookingsPage() {
  const { showToast } = useToast();
  const [search,setSearch]=useState('');
  const [statusFilter,setStatusFilter]=useState('');
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [removing, setRemoving] = useState(null);
  const [removingBusy, setRemovingBusy] = useState(false);
  const [removeError, setRemoveError] = useState('');

  async function refreshServices() {
    try {
      const result = await adminRequest('/admin/services');
      setServices(result.services);
    } catch (error) {
      showToast('Refresh failed: ' + error.message, 'error');
    }
  }

  async function deleteService() {
    setRemovingBusy(true);
    try {
      const result = await adminRequest('/admin/services/' + removing.id, { method:'DELETE' });
      if (!result.success) throw new Error(result.message || 'Deletion not confirmed.');
      setServices(list => list.filter(s => s.id !== removing.id));
      setRemoving(null);
      showToast('Service deleted');
      await refreshServices();
    } catch (error) {
      setRemoveError(error.message);
    } finally {
      setRemovingBusy(false);
    }
  }
  const [blockedDates, setBlockedDates] = useState([]);

  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newBlockedReason, setNewBlockedReason] = useState('');

  useEffect(() => {
    let active=true;
    function refresh(){
      adminRequest('/admin/bookings')
      .then((res) => {
        if(!active)return;
        setBookings(res.bookings || []);
        setServices(res.services || []);
        setBlockedDates(res.blockedDates || []);
      })
      .catch((err) => {if(active)showToast(err.message, 'error')});
    }
    refresh();
    window.addEventListener('focus',refresh);
    const timer=setInterval(()=>{if(!document.hidden)refresh()},30000);
    return ()=>{active=false;window.removeEventListener('focus',refresh);clearInterval(timer)};
  }, [showToast]);

  const updateBookingStatus = async (booking, status) => {
    try {
      const res = await adminRequest(`/admin/bookings/${booking.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? res.booking : b)));
      showToast(`${booking.bookingNumber} marked "${status}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const [editing, setEditing] = useState(null);

  const addBlockedDate = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/blocked-dates', {
        method: 'POST',
        body: JSON.stringify({ date: newBlockedDate, reason: newBlockedReason }),
      });
      setBlockedDates((prev) => [...prev, res.blockedDate]);
      setNewBlockedDate('');
      setNewBlockedReason('');
      showToast(`Blocked ${res.blockedDate.date}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const removeBlockedDate = async (id) => {
    try {
      await adminRequest(`/admin/blocked-dates/${id}`, { method: 'DELETE' });
      setBlockedDates((prev) => prev.filter((d) => d.id !== id));
      showToast('Blocked date removed');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Service Bookings &amp; Availability</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Confirm appointments, update service starting prices, and block university exam dates.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input className="border rounded p-2" type="search" aria-label="Search bookings" placeholder="Reference, name or service" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Booking status" className="border rounded p-2" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>{BOOKING_STATUSES.map(s=><option key={s}>{s}</option>)}
        </select>
      </div>
      {/* Appointments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="request-table w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Booking ID</th>
                <th className="px-5 py-3">Service</th>
                <th className="px-5 py-3">Schedule &amp; Venue</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.filter(b=>(!statusFilter||b.status===statusFilter) &&
                [b.bookingNumber,b.customerName,b.serviceName,b.eventDate].join(' ').toLowerCase().includes(search.trim().toLowerCase())).map((b) => (
                <tr key={b.id} className="align-top hover:bg-slate-50/70">
                  <td data-label="Booking ID" className="px-5 py-3.5 font-mono font-semibold text-navy-950">
                    {b.bookingNumber}
                  </td>
                  <td data-label="Service" className="px-5 py-3.5">
                    <p className="font-semibold text-navy-950">{b.serviceName}</p>
                    <p className="text-xs text-slate-500">{b.peopleCount} person(s)</p>
                    {b.notes && <p className="text-xs text-slate-600 mt-1 max-w-xs">{b.notes}</p>}
                  </td>
                  <td data-label="Schedule &amp; Venue" className="px-5 py-3.5 text-xs text-slate-700">
                    <p className="font-semibold">
                      {b.eventDate} &bull; {b.timeSlot}
                    </p>
                    <p className="text-slate-500 mt-0.5 whitespace-normal wrap-anywhere">
                      {b.serviceAddress ? formatServiceAddress(b.serviceAddress) : [b.venueType,b.venueAddress].filter(Boolean).join(': ')}
                    </p>
                  </td>
                  <td data-label="Customer" className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{b.customerName}</p>
                    <p className="text-xs text-slate-500">{b.whatsappNumber}</p>
                    {b.email && <p className="text-xs break-all">{b.email}</p>}
                  </td>
                  <td data-label="Status" className="px-5 py-3.5 space-y-1.5">
                    <StatusBadge label={b.status} />
                    <select
                      aria-label={'Status for '+b.bookingNumber}
                      disabled={['Completed','Cancelled'].includes(b.status)}
                      value={b.status}
                      onChange={(e) => updateBookingStatus(b, e.target.value)}
                      className="block w-full text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                    >
                      {BOOKING_STATUSES.filter(st=>st===b.status || st==='Cancelled' ||
                        (b.status==='Pending'?st==='Confirmed':st==='Completed')).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Service Starting Prices + Blocked Dates */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-navy-950">Manage services</h2>
            {!editing && <button className="text-sm font-semibold text-navy-800" onClick={() => setEditing({ isActive:false })}>+ Add service</button>}
          </div>
          {editing ? <ServiceEditor service={editing} cancel={() => setEditing(null)} saved={service => {
            setServices(prev => editing.id ? prev.map(s => s.id === service.id ? service : s) : [...prev, service]);
            setEditing(null);
            refreshServices();
          }} /> : services.map(srv => (
            <div key={srv.id} className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl p-3">
              <div>
                <p className="font-semibold text-sm text-navy-950">{srv.name} {!srv.isActive && '· Hidden'}</p>
                <p className="text-xs text-slate-500">{srv.pricePlaceholder}</p>
              </div>
              <div className="flex flex-wrap gap-3 text-sm font-semibold">
                <button className="text-navy-800" onClick={() => setEditing(srv)}>Edit</button>
                <button className="text-rose-700" onClick={() => { setRemoveError(''); setRemoving(srv); }}>Delete</button>
              </div>
            </div>
          ))}
          {removing && <ManagementDialog title={'Delete ' + removing.name + '?'} action="Delete service"
            busy={removingBusy} danger onAction={deleteService} onCancel={() => setRemoving(null)}>
            <p>Services with bookings cannot be deleted. You can unpublish them instead.</p>
            {removeError && <p role="alert" className="text-rose-800">{removeError}</p>}
          </ManagementDialog>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <CalendarX2 className="h-4 w-4 text-rose-600" />
            <h2 className="font-bold text-base text-navy-950">Blocked Exam / Holiday Dates</h2>
          </div>

          <form onSubmit={addBlockedDate} className="flex flex-col sm:flex-row gap-2">
            <input
              type="date"
              required
              value={newBlockedDate}
              onChange={(e) => setNewBlockedDate(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              required
              value={newBlockedReason}
              onChange={(e) => setNewBlockedReason(e.target.value)}
              placeholder="Reason (e.g. Semester Exams)"
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold"
            >
              Block
            </button>
          </form>

          <div className="divide-y divide-slate-100">
            {blockedDates.map((d) => (
              <div key={d.id} className="py-2 flex items-center justify-between text-xs">
                <span>
                  <strong className="font-mono text-navy-950">{d.date}</strong> &mdash; {d.reason}
                </span>
                <button
                  type="button"
                  onClick={() => removeBlockedDate(d.id)}
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ServiceEditor({ service, cancel, saved }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const input = 'block w-full rounded-xl border border-slate-200 px-3 py-2 mt-1';
  async function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const days=values.getAll('serviceDay').map(Number);
    const opens=values.get('opens'),closes=values.get('closes');
    const availability=days.length||opens||closes?{days,opens,closes}:null;
    if(availability&&(!days.length||!opens||!closes||opens===closes))
      return showToast('Choose working days and distinct opening and closing times.','error');
    const body = new FormData();
    const data = {
      name: values.get('name'), description: values.get('description'),
      durationMinutes: values.get('duration') === '' ? null : Number(values.get('duration')),
      availability,
      startingPrice: values.get('price') === '' ? null : Number(values.get('price')),
      isActive: values.has('active'),
      ...(service.demo ? {demo:values.has('demo')} : {}),
    };
    for (const field of ['image', 'banner']) {
      const file = values.get(field);
      if (file?.size) data[field] = 'upload';
      else if (values.has('remove-' + field)) data[field] = 'remove';
      if (file?.size) body.append('photos', file);
    }
    if (service.id) {
      for (const key of Object.keys(data)) {
        if (data[key] === service[key]) delete data[key];
      }
      if (!Object.keys(data).length) return showToast('No changes to save.');
    }
    body.append('service', JSON.stringify(data));
    setBusy(true);
    try {
      const result = await adminRequest('/admin/services' + (service.id ? '/' + service.id : ''), {
        method: service.id ? 'PATCH' : 'POST', body,
      });
      if (!result.success || !result.service) throw new Error(result.message || 'Save not confirmed.');
      saved(result.service);
      showToast('Service saved');
    } catch (error) {
      showToast(error.message, 'error');
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="text-sm">
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className="block">Service name<input name="name" className={input} required minLength={2} maxLength={80} defaultValue={service.name} /></label>
      <label className="block">Description<textarea name="description" className={input} required maxLength={1200} defaultValue={service.description} /></label>
      <label className="block">Duration in minutes<input name="duration" className={input} type="number" min="1" max="1440" defaultValue={service.durationMinutes ?? ''} /></label>
      <p>Booking requires approved pricing and duration. Changing either value requires fresh approval of that value.</p>
      <p>Price {service.priceApproved?'approved':'pending approval'} · Duration {service.durationApproved?'approved':'pending approval'}</p>
      <fieldset><legend>Working days (IST)</legend>
        <div className="flex flex-wrap gap-3">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,i)=>
          <label key={day}><input type="checkbox" name="serviceDay" value={i} defaultChecked={service.availability?.days?.includes(i)}/> {day}</label>)}</div>
        <label>Opens<input type="time" className={input} name="opens" defaultValue={service.availability?.opens||''}/></label>
        <label>Closes<input type="time" className={input} name="closes" defaultValue={service.availability?.closes||''}/></label>
        <p>Leave all blank to keep booking closed. Earlier closing times mean the next day.</p>
      </fieldset>
      <label className="block">Starting price (₹, optional)<input name="price" className={input} type="number" min="0" step="0.01" defaultValue={service.startingPrice ?? ''} /></label>
      {['image', 'banner'].map(field => <div key={field}>
        <label className="block">{field === 'image' ? 'Service card image' : 'Booking page banner'}
          <input type="file" className={input} name={field} accept="image/jpeg,image/png,image/webp" />
        </label>
        {service[field] && <div className="mt-2 flex items-center gap-3">
          {service[field].startsWith('http') && <img src={service[field]} alt={field} className="w-16 h-12 object-contain" />}
          <label><input type="checkbox" name={'remove-' + field} /> Remove current {field}</label>
        </div>}
      </div>)}
      {service.demo && <label className="block"><input type="checkbox" name="demo" defaultChecked /> Demo service (clear after verifying details)</label>}
      <label className="block"><input type="checkbox" name="active" defaultChecked={service.isActive} /> Visible and bookable</label>
      <button className="bg-navy-800 text-white rounded-xl px-4 py-2">{busy ? 'Saving…' : 'Save service'}</button>
      <button type="button" onClick={cancel} className="ml-4">Cancel</button>
    </fieldset>
  </form>;
}
