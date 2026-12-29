import { useEffect, useState } from 'react';
import { Download, Eye, X } from 'lucide-react';
import { adminRequest, getStoredToken } from '../services/apiClient';
import { API_URL } from '../config/roles';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';

const ORDER_STATUSES = [
  'New',
  'Confirmed',
  'Packed',
  'Ready for pick-up',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES = ['Pending Verification (Demo)', 'Paid (Demo)', 'Refunded'];

export default function OrdersPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [testPayments,setTestPayments]=useState([]);
  const [paymentError,setPaymentError]=useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  const canEditFulfilment = ['super_admin', 'cdft_admin'].includes(admin?.role);
  const canEditPayment = ['super_admin', 'accounts_admin'].includes(admin?.role);
  const canExportCsv = ['super_admin', 'accounts_admin'].includes(admin?.role);

  const loadOrders = async () => {
    if(import.meta.env.VITE_RAZORPAY_TEST==='true'){
      setLoading(true);
      setTestPayments([]);
      try {
        const result=await adminRequest('/payments/admin',{cache:'no-store'});
        setTestPayments(result.orders);
        setPaymentError('');
      } catch (error){
        setPaymentError([401,403].includes(error.status)?
          'Sign in with order viewing permission to see test payments.':'Could not load test payments.');
      }
      finally {setLoading(false);}
      return;
    }
    try {
      const res = await adminRequest('/admin/orders');
      setOrders(res.orders || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleFulfilmentChange = async (order, nextStatus) => {
    try {
      const res = await adminRequest(`/admin/orders/${order.id}/fulfilment`, {
        method: 'PATCH',
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (selectedOrder?.id === order.id) setSelectedOrder(res.order);
      showToast(`${order.orderNumber} status updated to "${nextStatus}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handlePaymentChange = async (order, nextPayment) => {
    try {
      const res = await adminRequest(`/admin/orders/${order.id}/payment`, {
        method: 'PATCH',
        body: JSON.stringify({ paymentStatus: nextPayment }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (selectedOrder?.id === order.id) setSelectedOrder(res.order);
      showToast(`${order.orderNumber} payment marked "${nextPayment}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCsvExport = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/orders/export/csv`, {
        headers: { Authorization: `Bearer ${getStoredToken()}` },
      });
      if (!res.ok) throw new Error('CSV export denied for this role.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mrcas-bazaar-orders.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Orders CSV exported');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if(import.meta.env.VITE_RAZORPAY_TEST==='true'){
    return <section className="space-y-4">
      <h1 className="text-2xl font-bold text-navy-950">Razorpay test orders</h1>
      <p>Most recent 100 orders. Review indicates a capture after stock release. Do not fulfil test orders.</p>
      <button className="underline" disabled={loading} onClick={loadOrders}>Refresh</button>
      {paymentError && <p role="alert">{paymentError}</p>}
      {loading ? <p role="status">Loading...</p> : !testPayments.length && !paymentError && <p>No test orders.</p>}
      {testPayments.map(order=><article className="rounded-xl bg-white p-4 break-all" key={order.id}>
        <h2>{order.id}</h2>
        <p>{new Date(order.created_at).toLocaleString('en-IN')} &middot; {formatINR(Number(order.amount)/100)} &middot; <strong>{order.status}</strong></p>
      </article>)}
    </section>;
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Order Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {canEditFulfilment && canEditPayment
              ? 'Full order fulfilment and payment verification control.'
              : canEditFulfilment
                ? 'CDFT fulfilment control (payment verification restricted to Accounts).'
                : 'Accounts billing & UPI payment verification (fulfilment restricted to CDFT).'}
          </p>
        </div>

        {canExportCsv && (
          <button
            type="button"
            onClick={handleCsvExport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div role="region" aria-label="Orders, scroll horizontally for more columns" tabIndex={0}
          className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy-950">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Customer orders, payment and fulfilment status</caption>
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Order ID</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Payment Status</th>
                <th className="px-5 py-3">Fulfilment Status</th>
                <th className="px-5 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Loading orders...
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-navy-950">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{order.customerName}</p>
                      <p className="text-xs text-slate-500">
                        {order.phone} &bull; {order.pickupOnCampus ? 'Campus' : 'Delivery'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-navy-950">
                      {formatINR(order.total)}
                    </td>
                    <td className="px-5 py-3.5">
                      {canEditPayment ? (
                        <select
                          aria-label={`Payment status for ${order.orderNumber}`}
                          value={order.paymentStatus}
                          onChange={(e) => handlePaymentChange(order, e.target.value)}
                          className="text-xs font-medium border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                        >
                          {PAYMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge label={order.paymentStatus} />
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {canEditFulfilment ? (
                        <select
                          aria-label={`Fulfilment status for ${order.orderNumber}`}
                          value={order.orderStatus}
                          onChange={(e) => handleFulfilmentChange(order, e.target.value)}
                          className="text-xs font-medium border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge label={order.orderStatus} />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        aria-label={`View details for ${order.orderNumber}`}
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy-50 text-navy-800 hover:bg-navy-800 hover:text-white text-xs font-semibold transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs text-slate-500">Order Details</span>
                <h2 className="text-lg font-bold font-mono text-navy-950">
                  {selectedOrder.orderNumber}
                </h2>
              </div>
              <button
                aria-label={`Close details for ${selectedOrder.orderNumber}`}
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <StatusBadge label={selectedOrder.paymentStatus} />
              <StatusBadge label={selectedOrder.orderStatus} />
            </div>

            <div className="text-sm space-y-1 bg-slate-50 rounded-xl p-4 border border-slate-200">
              <p>
                <strong>Customer:</strong> {selectedOrder.customerName} ({selectedOrder.phone})
              </p>
              {selectedOrder.email && (
                <p>
                  <strong>Email:</strong> {selectedOrder.email}
                </p>
              )}
              <p>
                <strong>Delivery:</strong> {selectedOrder.address}
              </p>
              {selectedOrder.notes && (
                <p>
                  <strong>Notes:</strong> {selectedOrder.notes}
                </p>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <h3 className="font-semibold text-navy-950">Ordered Products</h3>
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between py-1.5 border-b border-slate-100">
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.name} × {item.qty}
                    </p>
                    <p className="text-xs text-slate-500">
                      {[item.selectedSize, item.selectedColour, item.personalisationNote]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                  <span className="font-semibold text-navy-950">
                    {formatINR(item.unitPrice * item.qty)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between font-bold text-navy-950 pt-2">
                <span>Total</span>
                <span>{formatINR(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
