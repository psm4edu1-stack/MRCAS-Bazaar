import {INDIAN_STATES,shippingPaise} from '../../../shipping.mjs';
import { useEffect, useRef, useState } from 'react';
import { Download, Eye, Plus, Trash2, X } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { orderCsv } from './orderCsv.mjs';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';

const statuses = {New:'Pending',Confirmed:'Confirmed',Packed:'Preparing',
  Shipped:'Out for delivery',Delivered:'Delivered',Cancelled:'Cancelled'};
function legacy(order) {
  return order.pickupOnCampus || !Object.hasOwn(statuses,order.orderStatus) ||
    !/^(cod|cash on delivery)$/i.test(order.paymentMethod || '');
}

function OrderDialog({children,onClose}) {
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} onCancel={onClose} aria-label="Order details"
    className="m-auto w-full max-w-lg rounded-2xl max-h-[90dvh] overflow-y-auto break-words backdrop:bg-black/50">
    {children}
  </dialog>;
}

export default function OrdersPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);

  const [paymentError,setPaymentError]=useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rates,setRates]=useState(null);
  const [whatsappEnabled,setWhatsappEnabled]=useState(false);
  const [cancellationEnabled,setCancellationEnabled]=useState(false);
  const [showWaModal, setShowWaModal] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [waBusy, setWaBusy] = useState(false);
  const [waError, setWaError] = useState('');
  const [waRequestId, setWaRequestId] = useState(() => crypto.randomUUID());
  const [waDelivery, setWaDelivery] = useState({name:'',phone:'',house:'',street:'',area:'',landmark:'',city:'',state:'',pin:'',instructions:''});
  const [waLines, setWaLines] = useState([{productId:'',qty:1,selectedSize:'',selectedColour:''}]);

  const openWaModal = async () => {
    setWaError('');
    setShowWaModal(true);
    try {
      const res = await adminRequest('/admin/products');
      setCatalogProducts((res.products || []).filter(p => p.status === 'active' && p.type === 'ready'));
    } catch {
      setWaError('Could not load active products.');
    }
  };

  const submitWaOrder = async (e) => {
    e.preventDefault();
    if (waBusy) return;
    setWaBusy(true);
    setWaError('');
    try {
      const payload = {
        requestId: waRequestId,
        delivery: {
          ...waDelivery,country:'India',
          name: waDelivery.name.trim(),
          phone: waDelivery.phone.replace(/\D/g, '').slice(-10),
          pin: waDelivery.pin.trim(),
        },
        lines: waLines.filter(l => l.productId).map(l => ({
          productId: l.productId,
          qty: Number(l.qty) || 1,
          selectedSize: l.selectedSize || '',
          selectedColour: l.selectedColour || '',
        })),
      };
      if (!payload.lines.length) throw new Error('Select at least one product.');
      const res = await adminRequest('/admin/orders/whatsapp', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setShowWaModal(false);
      setWaRequestId(crypto.randomUUID());
      setWaLines([{productId:'',qty:1,selectedSize:'',selectedColour:''}]);
      setWaDelivery({name:'',phone:'',house:'',street:'',area:'',landmark:'',city:'',state:'',pin:'',instructions:''});
      await loadOrders();
      showToast(`WhatsApp COD order ${res.order?.orderNumber || ''} recorded.`);
    } catch (err) {
      setWaError(err.message || 'Could not record WhatsApp order.');
    } finally {
      setWaBusy(false);
    }
  };

  const canEditFulfilment = ['super_admin', 'cdft_admin'].includes(admin?.role);
  const canReadFinance = ['super_admin', 'accounts_admin'].includes(admin?.role);
  const canExportCsv = ['super_admin', 'accounts_admin'].includes(admin?.role);

  const loadOrders = async () => {
    setLoading(true);
    setPaymentError('');
    try {
      const res = await adminRequest('/admin/orders');
      setOrders(res.orders || []);
      setRates(res.rates||null);
      setWhatsappEnabled(res.whatsappEnabled===true&&!!res.rates);
      setCancellationEnabled(res.cancellationEnabled===true);
    } catch (err) {
      setPaymentError('Orders unavailable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  async function recordCash(order){
    if(!window.confirm('Confirm cash received in full for '+order.orderNumber+' ('+formatINR(order.total)+')?'))return;
    try{
      const data=await adminRequest('/admin/orders/'+order.id+'/collection',{method:'PATCH',body:JSON.stringify({cashReceived:true})});
      setOrders(old=>old.map(row=>row.id===order.id?data.order:row));
      setSelectedOrder(data.order);
    }catch{showToast('Could not record collection. Refresh and check the order.','error')}
  }

  const handleFulfilmentChange = async (order, nextStatus) => {
    if(!window.confirm('Change '+order.orderNumber+' to '+statuses[nextStatus]+'?')) return;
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

  const handleCsvExport = async () => {
    try {
      const {orders} = await adminRequest('/admin/orders',{cache:'no-store'});
      const blob = new Blob([orderCsv(orders)],{type:'text/csv;charset=utf-8'});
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Order Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Home delivery &middot; Cash on Delivery. Fulfilment does not confirm collection.
            {canReadFinance && ' Cash reconciliation is awaiting approval.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canEditFulfilment && whatsappEnabled && (
            <button
              type="button"
              onClick={openWaModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-navy-800 text-navy-900 hover:bg-navy-50 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" /> Record WhatsApp Order
            </button>
          )}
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
      </div>

      {paymentError ? <p role="alert">{paymentError} <button className="underline" onClick={loadOrders}>Retry</button></p>
        : !loading && !orders.length && <p>No orders found.</p>}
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
                      <p className="font-medium text-slate-900">{order.customerName||'Restricted'}</p>
                      <p className="text-xs text-slate-500">
                        {legacy(order) ? 'Legacy / unconfirmed method' : order.channel === 'whatsapp' ? 'WhatsApp · COD Delivery' : 'Website · COD Delivery'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-navy-950">
                      {formatINR(order.total)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge label={order.paymentStatus || 'Unconfirmed'} />
                    </td>
                    <td className="px-5 py-3.5">
                      {canEditFulfilment && !order.readOnly && !legacy(order) ? (
                        <select
                          aria-label={`Fulfilment status for ${order.orderNumber}`}
                          value={order.orderStatus}
                          onChange={(e) => handleFulfilmentChange(order, e.target.value)}
                          className="text-xs font-medium border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                        >
                          {Object.keys(statuses).filter((st,i,all)=>!order.cod||st===order.orderStatus||
                            (st==='Cancelled' ? cancellationEnabled && !['Delivered','Cancelled'].includes(order.orderStatus)
                             : i===all.indexOf(order.orderStatus)+1)).map((st) => (
                            <option key={st} value={st}>
                              {statuses[st]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusBadge label={legacy(order)?order.orderStatus:statuses[order.orderStatus]} />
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

      {showWaModal && (
        <OrderDialog onClose={() => { if (!waBusy) setShowWaModal(false); }}>
          <form onSubmit={submitWaOrder} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs text-slate-500">Cash on Delivery</span>
                <h2 className="text-lg font-bold text-navy-950">Record Confirmed WhatsApp Order</h2>
              </div>
              <button type="button" disabled={waBusy} onClick={() => setShowWaModal(false)} aria-label="Close WhatsApp order form" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p>India only. Check order history before recording a repeat message.</p>
            <p className="text-xs text-slate-600">Prices, delivery fees, and stock are validated and deducted server-side using the same inventory as website orders.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Customer name *" value={waDelivery.name} onChange={e => setWaDelivery({...waDelivery, name: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input required type="tel" pattern="[6-9][0-9]{9}" placeholder="10-digit mobile *" value={waDelivery.phone} onChange={e => setWaDelivery({...waDelivery, phone: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input required placeholder="House / Flat *" value={waDelivery.house} onChange={e => setWaDelivery({...waDelivery, house: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input required placeholder="Street *" value={waDelivery.street} onChange={e => setWaDelivery({...waDelivery, street: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input required placeholder="Area *" value={waDelivery.area} onChange={e => setWaDelivery({...waDelivery, area: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input required placeholder="City *" value={waDelivery.city} onChange={e => setWaDelivery({...waDelivery, city: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input placeholder="Landmark (optional)" value={waDelivery.landmark} onChange={e=>setWaDelivery({...waDelivery,landmark:e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <select required aria-label="State or union territory" value={waDelivery.state} onChange={e=>setWaDelivery({...waDelivery,state:e.target.value})} className="min-w-0 border border-slate-200 rounded-lg px-3 py-2">
                <option value="">State or union territory *</option>
                {INDIAN_STATES.map(state=><option key={state}>{state}</option>)}
              </select>
              {rates && waDelivery.state && <p>Shipping per order {formatINR(shippingPaise(1,{country:'India',state:waDelivery.state},rates)/100)}</p>}
              <input required pattern="[1-9][0-9]{5}" placeholder="PIN code *" value={waDelivery.pin} onChange={e => setWaDelivery({...waDelivery, pin: e.target.value})} className="border border-slate-200 rounded-lg px-3 py-2" />
              <input placeholder="Instructions (optional)" value={waDelivery.instructions} onChange={e => setWaDelivery({...waDelivery, instructions: e.target.value})} className="sm:col-span-2 border border-slate-200 rounded-lg px-3 py-2" />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-navy-950">Products</h3>
                <button type="button" onClick={() => setWaLines(prev => [...prev, {productId:'',qty:1,selectedSize:'',selectedColour:''}])} className="text-xs font-semibold text-navy-800 hover:underline">+ Add item</button>
              </div>
              {waLines.map((line, idx) => {
                const prod = catalogProducts.find(p => p.id === line.productId);
                return (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center border border-slate-100 rounded-lg p-2">
                    <select required value={line.productId} onChange={e => setWaLines(prev => prev.map((l, i) => i === idx ? {...l, productId: e.target.value, selectedSize:'', selectedColour:''} : l))} className="sm:col-span-6 border border-slate-200 rounded px-2 py-1.5 text-xs">
                      <option value="">Select product…</option>
                      {catalogProducts.map(p => <option key={p.id} value={p.id}>{p.name} ({formatINR(p.price)}, stock {p.stockQty})</option>)}
                    </select>
                    <input type="number" min={1} max={50} value={line.qty} onChange={e => setWaLines(prev => prev.map((l, i) => i === idx ? {...l, qty: e.target.value} : l))} className="sm:col-span-2 border border-slate-200 rounded px-2 py-1.5 text-xs" aria-label="Quantity" />
                    {prod?.sizes?.length > 0 && (
                      <select required value={line.selectedSize} onChange={e => setWaLines(prev => prev.map((l, i) => i === idx ? {...l, selectedSize: e.target.value} : l))} className="sm:col-span-2 border border-slate-200 rounded px-2 py-1.5 text-xs">
                        <option value="">Size…</option>
                        {prod.sizes.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    )}
                    {prod?.colours?.length > 0 && (
                      <select required value={line.selectedColour} onChange={e => setWaLines(prev => prev.map((l, i) => i === idx ? {...l, selectedColour: e.target.value} : l))} className="sm:col-span-2 border border-slate-200 rounded px-2 py-1.5 text-xs">
                        <option value="">Colour…</option>
                        {prod.colours.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    )}
                    {waLines.length > 1 && (
                      <button type="button" onClick={() => setWaLines(prev => prev.filter((_, i) => i !== idx))} aria-label="Remove item" className="text-rose-600 p-1"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </div>
                );
              })}
            </div>
            {waError && <p role="alert" className="text-xs text-rose-700">{waError}</p>}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" disabled={waBusy} onClick={() => setShowWaModal(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-200">Cancel</button>
              <button type="submit" disabled={waBusy} className="px-4 py-2 text-sm rounded-lg bg-navy-800 text-white font-semibold disabled:opacity-60">{waBusy ? 'Saving…' : 'Record COD Order'}</button>
            </div>
          </form>
        </OrderDialog>
      )}

      {selectedOrder && (
        <OrderDialog onClose={()=>setSelectedOrder(null)}>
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
              {canReadFinance&&!selectedOrder.readOnly&&selectedOrder.cod&&selectedOrder.orderStatus==='Delivered'&&selectedOrder.paymentStatus==='COD pending'&&
                <button type="button" className="border rounded-lg p-2" onClick={()=>recordCash(selectedOrder)}>Record cash received</button>}
              <StatusBadge label={legacy(selectedOrder)?selectedOrder.orderStatus:statuses[selectedOrder.orderStatus]} />
            </div>

            <div className="text-sm space-y-1 bg-slate-50 rounded-xl p-4 border border-slate-200">
              <p>
                <strong>Placed</strong> {selectedOrder.createdAt || 'Unavailable'}</p>
              <p>{legacy(selectedOrder) && 'Legacy / unconfirmed method '}{selectedOrder.paymentMethod}</p>
              <p><strong>Customer:</strong> {canEditFulfilment ? [selectedOrder.customerName,selectedOrder.phone].filter(Boolean).join(' · ') : 'Restricted'}
              </p>
              {canEditFulfilment && selectedOrder.email && (
                <p>
                  <strong>Email:</strong> {selectedOrder.email}
                </p>
              )}
              <p>
                <strong>Delivery:</strong> {selectedOrder.pickupOnCampus ? 'Legacy fulfilment' : canEditFulfilment ? selectedOrder.address : 'Home delivery'}
              </p>
              {canEditFulfilment && selectedOrder.notes && (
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
                      {item.name} × {item.qty} at {formatINR(item.unitPrice)}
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
                <div>{[['Subtotal',selectedOrder.subtotal],['Discount',selectedOrder.discountAmount],['Delivery',selectedOrder.shippingFee]].map(([label,value])=><p key={label}>{label} {value==null?'Unconfirmed':formatINR(value)}</p>)}Total</div>
                <span>{formatINR(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        </OrderDialog>
      )}
    </div>
  );
}
