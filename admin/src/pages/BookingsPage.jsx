import { useEffect, useState } from 'react';
import { CalendarX2, Trash2 } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';

const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

export default function BookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);

  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newBlockedReason, setNewBlockedReason] = useState('');

  useEffect(() => {
    adminRequest('/admin/bookings')
      .then((res) => {
        setBookings(res.bookings || []);
        setServices(res.services || []);
        setBlockedDates(res.blockedDates || []);
      })
      .catch((err) => showToast(err.message, 'error'));
  }, []);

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

  const updateServicePrice = async (srv, nextPrice) => {
    try {
      const res = await adminRequest(`/admin/services/${srv.id}/price`, {
        method: 'PATCH',
        body: JSON.stringify({ startingPrice: nextPrice === '' ? null : Number(nextPrice) }),
      });
      setServices((prev) => prev.map((s) => (s.id === srv.id ? res.service : s)));
      showToast(`Updated starting price for ${srv.name}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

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

      {/* Appointments Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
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
              {bookings.map((b) => (
                <tr key={b.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono font-semibold text-navy-950">
                    {b.bookingNumber}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-navy-950">{b.serviceName}</p>
                    <p className="text-xs text-slate-500">{b.peopleCount} person(s)</p>
                    {b.notes && <p className="text-xs text-slate-600 mt-1 max-w-xs">{b.notes}</p>}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-700">
                    <p className="font-semibold">
                      {b.eventDate} &bull; {b.timeSlot}
                    </p>
                    <p className="text-slate-500 mt-0.5">
                      {b.venueType}: {b.venueAddress}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{b.customerName}</p>
                    <p className="text-xs text-slate-500">{b.whatsappNumber}</p>
                  </td>
                  <td className="px-5 py-3.5 space-y-1.5">
                    <StatusBadge label={b.status} />
                    <select
                      value={b.status}
                      onChange={(e) => updateBookingStatus(b, e.target.value)}
                      className="block w-full text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                    >
                      {BOOKING_STATUSES.map((st) => (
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
          <h2 className="font-bold text-base text-navy-950">
            Editable Service Starting Prices
          </h2>
          <p className="text-xs text-slate-500">
            Leave blank to display &ldquo;[TBD — Price Pending Confirmation]&rdquo; on the customer
            Services page.
          </p>
          <div className="space-y-3">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="flex items-center justify-between gap-3 border border-slate-100 rounded-xl p-3"
              >
                <div>
                  <p className="font-semibold text-sm text-navy-950">{srv.name}</p>
                  <p className="text-[11px] text-slate-500">{srv.pricePlaceholder}</p>
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder="TBD"
                  defaultValue={srv.startingPrice ?? ''}
                  onBlur={(e) => updateServicePrice(srv, e.target.value)}
                  className="w-24 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            ))}
          </div>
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
