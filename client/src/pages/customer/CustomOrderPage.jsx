import { useCustomerAuth } from '../../context/CustomerAuth';
import { useState } from 'react';
import { CheckCircle2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';

const CUSTOM_OPTIONS = [
  'Home Décor — Custom Wall Art / String Art / Jute / Crochet',
  'Accessories — Custom Kundan Bangles / Hair Clips / Brooches',
  'Others — Hand-painted Saree / Custom Embroidery / T-Shirt / Keychain',
];

export default function CustomOrderPage({ embedded = false }) {
  const { requireLogin } = useCustomerAuth();
  const { submitCustomRequest } = useStore();
  const { showToast } = useToast();

  const [categoryLabel, setCategoryLabel] = useState(CUSTOM_OPTIONS[0]);
  const [details, setDetails] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [referenceFileName, setReferenceFileName] = useState('');
  const [referenceImageData, setReferenceImageData] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [neededBy, setNeededBy] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setReferenceFileName('');
      setReferenceImageData('');
      return;
    }
    setReferenceFileName(file.name);
    if (file.size <= 350 * 1024) {
      const reader = new FileReader();
      reader.onload = () => setReferenceImageData(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setReferenceImageData('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !requireLogin()) return;
    if (!details.trim() || !customerName.trim() || whatsappNumber.replace(/\D/g, '').length < 10) {
      showToast('Please complete description, your name, and a 10-digit WhatsApp number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const record = await submitCustomRequest({
        categoryLabel,
        details: details.trim(),
        additionalNotes: additionalNotes.trim(),
        referenceFileName,
        referenceImageData,
        quantity: Number(quantity) || 1,
        neededBy,
        customerName: customerName.trim(),
        whatsappNumber: whatsappNumber.replace(/\D/g, '').slice(-10),
        whatsappConsent,
      });

      setSubmitted(record);
      showToast(`Custom request ${record.requestNumber} submitted!`);
    } catch (err) {
      showToast(err.message || 'Could not submit custom request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formContent = submitted ? (
    <div className="bg-porcelain border border-emerald-200 rounded-2xl p-6 sm:p-8 space-y-4">
      <div className="flex items-center gap-3 text-emerald-700">
        <CheckCircle2 className="h-7 w-7 shrink-0" />
        <h2 className="text-xl font-semibold">Request {submitted.requestNumber} received!</h2>
      </div>
      <p className="text-sm text-charcoal">
        Your custom request for <strong>{submitted.categoryLabel}</strong> has been saved to the
        shared backend. Our CDFT coordinator will review it and contact you on{' '}
        <strong>{submitted.whatsappNumber}</strong>.
      </p>
      <div className="pt-2">
        <button
          type="button"
          onClick={() => {
            setSubmitted(null);
            setDetails('');
            setAdditionalNotes('');
            setReferenceFileName('');
            setReferenceImageData('');
          }}
          className="px-5 py-2.5 rounded-xl bg-midnight text-white text-sm font-semibold"
        >
          Submit another request
        </button>
      </div>
    </div>
  ) : (
    <form
      onSubmit={handleSubmit}
      className={
        embedded
          ? 'space-y-4'
          : 'bg-porcelain border border-sand rounded-2xl p-6 sm:p-8 space-y-5'
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-charcoal mb-1.5">
            Customer name *
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-charcoal mb-1.5">
            WhatsApp / mobile number *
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
      </div>

      <div>
        <label className="block text-xs font-semibold text-charcoal mb-1.5">
          Product category *
        </label>
        <select
          value={categoryLabel}
          onChange={(e) => setCategoryLabel(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl bg-porcelain focus:outline-none focus:border-charcoal"
        >
          {CUSTOM_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-charcoal mb-1.5">
          Custom design description *
        </label>
        <textarea
          rows={3}
          required
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Colours, motif, name or text, size, occasion..."
          className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-charcoal mb-1.5">
          Reference image attachment (optional)
        </label>
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-sand rounded-xl p-4 sm:p-5 cursor-pointer hover:border-charcoal transition-colors bg-ivory/50">
          <Upload className="h-5 w-5 text-midnight mb-1" />
          <span className="text-xs sm:text-sm text-charcoal text-center">
            {referenceFileName
              ? `Attached: ${referenceFileName}`
              : 'Click to attach reference image (JPG/PNG)'}
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-charcoal mb-1.5">
            Required quantity *
          </label>
          <input
            type="number"
            required
            min="1"
            max="50"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-charcoal mb-1.5">
            Required delivery date *
          </label>
          <input
            type="date"
            required
            value={neededBy}
            onChange={(e) => setNeededBy(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-charcoal mb-1.5">
          Additional requirements (optional)
        </label>
        <input
          type="text"
          value={additionalNotes}
          onChange={(e) => setAdditionalNotes(e.target.value)}
          placeholder="Gift packaging, campus pickup preference, or saree shade matching"
          className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
        />
      </div>

      <label className="flex items-center gap-2.5 text-xs sm:text-sm text-charcoal cursor-pointer">
        <input
          type="checkbox"
          checked={whatsappConsent}
          onChange={(e) => setWhatsappConsent(e.target.checked)}
          className="accent-midnight h-4 w-4"
        />
        I agree to be contacted on WhatsApp about this custom design request.
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl bg-midnight hover:bg-deep-navy disabled:opacity-60 text-white font-semibold text-sm transition-colors"
      >
        {submitting ? 'Submitting...' : 'Submit custom request'}
      </button>
    </form>
  );

  if (embedded) {
    return formContent;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 max-w-2xl">
        <p className="eyebrow mb-3">Made to order</p>
        <h1 className="text-3xl font-semibold text-midnight">Request a custom piece</h1>
        <p className="text-sm sm:text-base text-charcoal mt-1.5">
          Tell us what you have in mind. Our CDFT students will share a design sketch and price
          quote within 2 working days.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8">{formContent}</div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-porcelain border border-sand rounded-2xl p-6 space-y-4">
            <h2 className="font-semibold text-base text-midnight">How custom orders work</h2>
            <ol className="space-y-3 text-sm text-charcoal list-decimal list-inside">
              <li>You send the request with colour or motif notes.</li>
              <li>Students share a sketch and price quote on WhatsApp.</li>
              <li>You confirm with a small advance via UPI.</li>
              <li>Students craft it and share progress photos.</li>
              <li>Pick up free on campus or get it delivered.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
