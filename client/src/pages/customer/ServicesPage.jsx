import { useCustomerAuth } from '../../context/CustomerAuth';
import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import SmartImage from '../../components/common/SmartImage';

const TIME_SLOTS = ['Morning (9 AM – 12 PM)', 'Afternoon (1 PM – 4 PM)', 'Evening (4 PM – 7 PM)'];

export default function ServicesSection({ embedded = false }) {
  const [searchParams] = useSearchParams();
  const { services, blockedDates, submitServiceBooking, submissionsDisabled } = useStore();
  const { showToast } = useToast();

  const [choice, setSelectedService] = useState('');
  const requested = choice || searchParams.get('service') || '';
  const matched = services.find(s => s.name.toLowerCase() === requested.toLowerCase()) || services[0];
  const selectedService = matched?.name || '';

  const formRef = useRef(null);
  const bookingScroll = useRef(null);
  const { requireLogin } = useCustomerAuth();

  const [eventDate, setEventDate] = useState('');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [peopleCount, setPeopleCount] = useState(1);
  const [venueType, setVenueType] = useState('MRCAS campus');
  const [customerName, setCustomerName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [venueAddress, setVenueAddress] = useState('MRCAS CDFT Studio, Madurai');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [booked, setBooked] = useState(null);

  const blockedMatch = blockedDates.find((b) => b.date === eventDate);

  const handleBookNowClick = (serviceName) => {
    if (submissionsDisabled) {
      showToast('Service bookings are unavailable during this preview.', 'error');
      return;
    }
    setSelectedService(serviceName);
    setBooked(null);
    bookingScroll.current = window.scrollY;
    formRef.current?.showModal();
  };

  const handleVenueTypeChange = (nextVenueType) => {
    setVenueType(nextVenueType);
    if (nextVenueType === 'MRCAS campus') {
      setVenueAddress('MRCAS CDFT Studio, Madurai');
    } else if (venueAddress === 'MRCAS CDFT Studio, Madurai') {
      setVenueAddress('');
    }
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (submissionsDisabled) {
      showToast('Service bookings are unavailable during this preview.', 'error');
      return;
    }
    if (submitting || !requireLogin()) return;
    if (!eventDate) {
      showToast('Please select an event date.', 'error');
      return;
    }
    if (blockedMatch) {
      showToast(`Bookings unavailable on ${eventDate} (${blockedMatch.reason}).`, 'error');
      return;
    }
    if (!customerName.trim() || whatsappNumber.replace(/\D/g, '').length < 10) {
      showToast('Please enter your name and a valid 10-digit WhatsApp number.', 'error');
      return;
    }
    if (venueType === 'External venue' && !venueAddress.trim()) {
      showToast('Please enter the external venue address in Madurai.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const record = await submitServiceBooking({
        serviceName: selectedService,
        eventDate,
        timeSlot,
        peopleCount: Number(peopleCount) || 1,
        venueType,
        venueAddress: venueAddress.trim() || 'MRCAS CDFT Studio, Madurai',
        customerName: customerName.trim(),
        whatsappNumber: whatsappNumber.replace(/\D/g, '').slice(-10),
        notes: notes.trim(),
      });

      setBooked(record);
      showToast(`Booking ${record.bookingNumber} submitted!`);
    } catch (err) {
      showToast(err.message || 'Could not submit service booking.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="creative-services" data-nav-section="/services" aria-label="Student Styling Services" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="collection-intro">
        <p className="eyebrow mb-3">On campus &amp; in Madurai</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">Student Styling Services</h1>
        <p className="text-sm sm:text-base text-charcoal mt-1.5">
          {services.length
            ? submissionsDisabled
              ? 'Explore student services in read-only preview mode. Bookings are temporarily unavailable.'
              : 'Book a student service on the MRCAS campus or at your venue in Madurai.'
            : 'No services are currently available.'}
        </p>
      </div>

      {matched?.banner && <SmartImage key={matched.banner} src={matched.banner} alt={matched.name + ' banner'}
        className="w-full max-h-80 rounded-2xl object-contain" />}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {services.map((srv) => {
          const active = selectedService === srv.name;
          return (
            <div
              key={srv.id || srv.name}
              className={`rounded-2xl overflow-hidden border bg-porcelain flex flex-col justify-between transition-all ${
                active
                  ? 'border-gold ring-2 ring-gold/30 shadow-sm'
                  : 'border-sand hover:border-gold hover:shadow-panel'
              }`}
            >
              <div>
                <div className="aspect-[4/3] bg-ivory overflow-hidden">
                  <SmartImage
                    src={srv.image}
                    alt={srv.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <h2 className="font-semibold text-2xl text-midnight">{srv.name}</h2>
                  <p className="text-xs sm:text-sm text-charcoal leading-relaxed">
                    {srv.description}
                  </p>
                  <p className="inline-block text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                    {srv.pricePlaceholder}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-1">
                <button
                  type="button"
                  disabled={submissionsDisabled}
                  onClick={() => handleBookNowClick(srv.name)}
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    submissionsDisabled
                      ? 'bg-sand/60 text-midnight/60 cursor-not-allowed'
                      : active
                        ? 'bg-midnight text-white hover:bg-deep-navy'
                        : 'bg-ivory text-midnight hover:bg-midnight hover:text-white'
                  }`}
                >
                  {submissionsDisabled ? 'Booking unavailable in preview' : 'Book Now'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Booking Form + Good to Know */}
      <dialog ref={formRef} aria-label="Book a student service" onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.currentTarget.close();
      }} onClose={() => {
        if (bookingScroll.current === null) return;
        window.scrollTo({ top:bookingScroll.current, behavior:'instant' });
        bookingScroll.current = null;
      }} className="m-auto max-h-[90dvh] w-[min(94vw,72rem)] overflow-auto rounded-2xl border border-gold bg-white p-5 backdrop:bg-midnight/60">
        <button type="button" onClick={() => formRef.current.close()} className="mb-3 underline">Close booking</button>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {booked ? (
            <div className="bg-porcelain border border-emerald-200 rounded-2xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3 text-emerald-700">
                <CheckCircle2 className="h-7 w-7 shrink-0" />
                <h2 className="text-xl font-semibold">
                  Booking Request {booked.bookingNumber} Submitted!
                </h2>
              </div>
              <p className="text-sm text-charcoal">
                Service: <strong>{booked.serviceName}</strong> on{' '}
                <strong>{booked.eventDate}</strong> ({booked.timeSlot}) for{' '}
                <strong>{booked.peopleCount}</strong> person(s) at{' '}
                <strong>{booked.venueAddress}</strong>. Our CDFT coordinator will confirm slot
                availability on WhatsApp ({booked.whatsappNumber}).
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setBooked(null)}
                  className="px-5 py-2.5 rounded-xl bg-midnight text-white text-sm font-semibold"
                >
                  Book another slot
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleBooking}
              className="bg-porcelain border border-sand rounded-2xl p-5 sm:p-8 space-y-5"
            >
              <div className="flex items-center gap-2 border-b border-sand pb-3">
                <Calendar className="h-5 w-5 text-midnight" />
                <h2 className="font-semibold text-lg text-midnight">
                  Book Service &bull; {selectedService}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Selected service *
                  </label>
                  <select
                    value={selectedService}
                    onChange={(e) => setSelectedService(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl bg-porcelain focus:outline-none focus:border-charcoal"
                  >
                    {services.map((srv) => (
                      <option key={srv.id || srv.name} value={srv.name}>
                        {srv.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Event date *
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                  {blockedMatch && (
                    <p className="text-xs text-rose-600 mt-1">
                      Unavailable: {blockedMatch.reason}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Time slot *
                  </label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl bg-porcelain focus:outline-none focus:border-charcoal"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Number of people *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="30"
                    value={peopleCount}
                    onChange={(e) => setPeopleCount(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Customer name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Mobile / WhatsApp number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="10-digit WhatsApp number"
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Venue type *
                  </label>
                  <select
                    value={venueType}
                    onChange={(e) => handleVenueTypeChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl bg-porcelain focus:outline-none focus:border-charcoal"
                  >
                    <option value="MRCAS campus">MRCAS campus</option>
                    <option value="External venue">External venue</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1.5">
                    Venue address {venueType === 'External venue' ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={venueType === 'External venue'}
                    value={venueAddress}
                    onChange={(e) => setVenueAddress(e.target.value)}
                    placeholder="Campus room or Madurai venue address"
                    className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1.5">
                  Additional requirements
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Design style, bridal or simple, saree count for pre-pleating..."
                  className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-midnight hover:bg-deep-navy disabled:opacity-60 text-white font-semibold text-sm transition-colors"
              >
                {submitting ? 'Submitting booking...' : 'Submit booking request'}
              </button>
            </form>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-porcelain border border-sand rounded-2xl p-6 space-y-3">
            <h3 className="font-semibold text-base text-midnight">Booking Guidelines</h3>
            <p className="text-sm text-charcoal leading-relaxed">
              Bookings are confirmed on WhatsApp after checking student availability. Final pricing
              is shared upon confirmation based on design complexity and group size.
            </p>
            <div className="pt-2 border-t border-sand text-xs text-charcoal">
              <p className="font-semibold text-charcoal mb-1">Blocked calendar dates:</p>
              <ul className="list-disc list-inside space-y-0.5">
                {blockedDates.map((d) => (
                  <li key={d.id || d.date}>
                    {d.date} — {d.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>

        </aside>
        </div>
      </dialog>
    </section>
  );
}
