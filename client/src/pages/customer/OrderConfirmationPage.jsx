import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { UPI_ID, WHATSAPP_NUMBER } from '../../config/constants';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const { getLastOrder, settings } = useStore();

  const lastOrder = getLastOrder();
  const order =
    location.state?.order ||
    (lastOrder?.orderNumber === orderNumber ? lastOrder : null);

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-navy-950">Order {orderNumber}</h1>
        <p className="text-sm text-slate-600">
          Use your Order ID and mobile number to view your live order status.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to={`/track-order?order=${encodeURIComponent(orderNumber || '')}`}
            className="px-5 py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold"
          >
            Track order
          </Link>
          <Link
            to="/shop"
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-navy-900 text-sm font-semibold"
          >
            Return to shop
          </Link>
        </div>
      </div>
    );
  }

  const waUrl = buildWhatsAppUrl(
    settings?.whatsappNumber || WHATSAPP_NUMBER,
    `Hello MRCAS Bazaar! I just placed order ${order.orderNumber} for ${formatINR(
      order.total
    )} (${order.customerName}). Please confirm.`
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-8 w-8 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Demo Order Confirmed
            </span>
            <h1 className="text-2xl font-bold text-navy-950 mt-0.5">
              Thank you, {order.customerName}!
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Your Order ID is{' '}
              <strong className="text-navy-950 font-mono">{order.orderNumber}</strong>. Keep this
              ID and your mobile number to track fulfilment status.
            </p>
          </div>
        </div>

        {/* Demo UPI QR Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 bg-navy-50 border border-navy-100 rounded-2xl p-5 items-center">
          <div className="sm:col-span-4 flex justify-center">
            <img
              src="/images/upi-qr-demo.svg"
              alt="Demo College UPI QR Code"
              className="w-40 h-40 rounded-xl border border-slate-200 bg-white p-2"
            />
          </div>
          <div className="sm:col-span-8 space-y-2.5 text-sm">
            <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
              DEMO UPI QR — NO REAL PAYMENT PROCESSED
            </div>
            <p className="font-semibold text-navy-950">
              Payable Amount: <span className="text-lg">{formatINR(order.total)}</span>
            </p>
            <p className="text-xs text-slate-600">
              College UPI ID:{' '}
              <code className="bg-white px-2 py-0.5 rounded">{settings?.upiId || UPI_ID}</code>
            </p>
            <p className="text-xs text-slate-600">
              In Phase 1 MVP, customers pay via college UPI QR and send the screenshot on WhatsApp.
              Accounts verifies and marks the order Paid in the Admin Portal.
            </p>
          </div>
        </div>

        {/* Summary */}
        <div className="border-t border-slate-200 pt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Delivery Method</span>
            <span className="font-medium text-navy-950 text-right">{order.address}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Items Ordered</span>
            <span className="font-medium text-navy-950 text-right">
              {order.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-whatsapp-600 hover:bg-whatsapp-700 text-white text-sm font-semibold"
          >
            <MessageCircle className="h-4 w-4" /> Send on WhatsApp
          </a>
          <Link
            to={`/track-order?order=${encodeURIComponent(order.orderNumber)}&phone=${encodeURIComponent(order.phone)}`}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            <Search className="h-4 w-4" /> Track order status
          </Link>
        </div>
      </div>
    </div>
  );
}
