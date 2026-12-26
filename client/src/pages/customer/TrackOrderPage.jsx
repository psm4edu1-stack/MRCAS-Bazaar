import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Circle, PackageCheck, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';

const STEPS = ['New', 'Confirmed', 'Packed', 'Ready for pick-up', 'Delivered'];

const SAMPLE_ORDER_HINTS = [
  { orderNumber: 'MB-2612-0001', phone: '9876543210' },
  { orderNumber: 'MB-2612-0002', phone: '9842112233' },
  { orderNumber: 'MB-2612-0003', phone: '9789001122' },
];

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const { trackOrder } = useStore();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState(searchParams.get('phone') || '');
  const [matchedOrder, setMatchedOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const performLookup = useCallback(
    async (ordNum, phoneNum) => {
      if (!ordNum.trim() || phoneNum.replace(/\D/g, '').length < 10) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const order = await trackOrder(ordNum.trim(), phoneNum.trim());
        setMatchedOrder(order);
      } catch (err) {
        setMatchedOrder(null);
        setErrorMsg(err.message || 'No matching order found.');
      } finally {
        setLoading(false);
      }
    },
    [trackOrder]
  );

  useEffect(() => {
    const qOrder = searchParams.get('order');
    const qPhone = searchParams.get('phone');
    if (qOrder && qPhone) {
      performLookup(qOrder, qPhone);
    }
  }, [searchParams, performLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    performLookup(orderNumber, phone);
  };

  const stepIndex = matchedOrder
    ? Math.max(
        0,
        STEPS.findIndex((s) => s.toLowerCase() === matchedOrder.orderStatus.toLowerCase())
      )
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <p className="eyebrow mb-3">Order updates</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">Track your order</h1>
        <p className="text-sm text-charcoal mt-1">
          Enter your Order ID and 10-digit registered mobile number to verify status with the
          backend.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-porcelain border border-sand rounded-2xl p-6 space-y-4 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">Order ID *</label>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. MB-2612-0001"
              className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1">
              Mobile Number *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-midnight hover:bg-deep-navy disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          <Search className="h-4 w-4" /> {loading ? 'Checking...' : 'Check status'}
        </button>

        {!import.meta.env.PROD && (
        <div className="pt-2 border-t border-sand flex flex-wrap items-center gap-2 text-xs text-charcoal">
          <span>Sample demo orders:</span>
          {SAMPLE_ORDER_HINTS.map((ord) => (
            <button
              key={ord.orderNumber}
              type="button"
              onClick={() => {
                setOrderNumber(ord.orderNumber);
                setPhone(ord.phone);
                performLookup(ord.orderNumber, ord.phone);
              }}
              className="px-2.5 py-1 rounded-lg bg-sand hover:bg-ivory text-midnight font-mono font-medium"
            >
              {ord.orderNumber}
            </button>
          ))}
        </div>
        )}
      </form>

      {errorMsg && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-900">
          {errorMsg}
        </div>
      )}

      {matchedOrder && (
        <div className="bg-porcelain border border-sand rounded-2xl p-6 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand pb-4">
            <div>
              <span className="text-xs text-charcoal">Order ID</span>
              <h2 className="text-xl font-semibold font-mono text-midnight">
                {matchedOrder.orderNumber}
              </h2>
              <p className="text-xs text-charcoal mt-0.5">
                Ordered on{' '}
                {new Date(matchedOrder.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge label={matchedOrder.paymentStatus} />
              <StatusBadge label={matchedOrder.orderStatus} />
            </div>
          </div>

          {matchedOrder.orderStatus === 'Cancelled' ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 font-medium">
              This order has been cancelled. Contact MRCAS Bazaar support for details.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STEPS.map((step, idx) => {
                const done = idx <= stepIndex;
                return (
                  <div
                    key={step}
                    aria-current={idx === stepIndex ? 'step' : undefined}
                    className={`p-3 rounded-xl border text-center space-y-1 ${
                      done
                        ? 'bg-midnight text-white border-midnight'
                        : 'bg-ivory text-charcoal border-sand'
                    }`}
                  >
                    {done ? <CheckCircle2 className="size-5 mx-auto text-gold" /> : <Circle className="size-5 mx-auto" />}
                    <p className="text-xs font-semibold">{step}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2 text-sm border-t border-sand pt-4">
            <div className="flex items-center gap-2 font-semibold text-midnight">
              <PackageCheck className="h-4 w-4 text-midnight" /> Ordered Products
            </div>
            {matchedOrder.items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-charcoal">
                <span>
                  {item.name} × {item.qty}
                </span>
                <span className="font-semibold">{formatINR(item.unitPrice * item.qty)}</span>
              </div>
            ))}
            <div className="flex justify-between font-semibold text-midnight pt-2 border-t border-sand">
              <span>Total ({matchedOrder.pickupOnCampus ? 'Campus Pick-up' : 'Delivery'})</span>
              <span>{formatINR(matchedOrder.total)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
