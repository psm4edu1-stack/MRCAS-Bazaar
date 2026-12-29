import {remainingStock, stockLimit} from '../../utils/catalogue';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Minus, Plus, ShieldAlert, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';
import { PREVIEW, SITE_URL, UPI_ID, UPI_QR_PATH, WHATSAPP_NUMBER } from '../../config/constants';
import SmartImage from '../../components/common/SmartImage';

// Phase 1 policy. Environment flags must not reactivate legacy checkout.
const COD_ONLY = true;
const paymentLabel = 'Cash on Delivery (COD)';

function paise(value) {
  if (typeof value !== 'number' || value < 0 || !Number.isSafeInteger(Math.round(value * 100))) return null;
  const cents = Math.round(value * 100);
  return cents / 100 === value ? cents : null;
}

function validChoice(options, choice) {
  return options?.length ? Array.isArray(options) && options.includes(choice) : !choice;
}

// Use catalogue fields only. Never serialize the cart, notes or contact form.
function orderDraft(cart, fee, discount) {
  if (!cart.length) return {error:'Add an item to start an order.'};
  const counts = new Map();
  const lines = ['Hello MRCAS Bazaar, please confirm availability and the final amount.', ''];
  const origin = URL.canParse(SITE_URL) ? new URL(SITE_URL) : null;
  const money = amount => formatINR(amount / 100);
  let subtotal = 0;
  for (const item of cart) {
    const {id, productId, name, qty, selectedSize, selectedColour, slug} = item;
    const unit = paise(item.price);
    if (!id || id !== productId || !name || !slug || item.readOnly || !unit ||
        !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return {error:'Check unavailable items, quantities and prices before ordering.'};
    }
    const count = (counts.get(id) || 0) + qty;
    if (count > stockLimit(item)) return {error:`Not enough stock for ${name}. Reduce the quantity or remove it.`};
    counts.set(id, count);
    if (!validChoice(item.sizes, selectedSize) || !validChoice(item.colours, selectedColour)) {
      return {error:`Choose the available size and colour again for ${name}.`};
    }
    subtotal += unit * qty;
    lines.push([name, selectedSize && 'Size: ' + selectedSize, selectedColour && 'Colour: ' + selectedColour]
      .filter(Boolean).join(' · '), `${qty} × ${money(unit)} = ${money(unit * qty)}`);
    if (origin?.protocol === 'https:' && !origin.username && !origin.password && !/^\.{1,2}$/.test(slug)) {
      lines.push(origin.origin + '/product/' + encodeURIComponent(slug));
    }
    lines.push('');
  }
  const delivery = paise(fee);
  const reduction = paise(discount);
  if (!Number.isSafeInteger(subtotal) || reduction === null || reduction > subtotal) {
    return {error:'Review the cart total and discount.'};
  }
  lines.push('Fulfilment: Delivery');
  lines.push('Payment method: ' + paymentLabel, 'Subtotal: ' + money(subtotal));
  if (reduction) lines.push('Discount: −' + money(reduction));
  const feeLabel = delivery === null ? 'Awaiting confirmation' : money(delivery);
  lines.push('Delivery fee: ' + feeLabel);
  const total = subtotal - reduction + (delivery ?? 0);
  if (!Number.isSafeInteger(total)) return {error:'Review the cart total.'};
  const payable = delivery === null ? 'Awaiting delivery fee' : money(total);
  lines.push('Total payable: ' + payable);
  return {message:lines.join('\n'), subtotal:money(subtotal), feeLabel, payable, pendingFee:delivery === null};
}

// The cart has no persisted manual order. Only an authenticated server response
// for a saved order may supply this prop in the future, never a cart estimate.
function ManualUpi({order}) {
  const ready = !PREVIEW && UPI_ID && UPI_QR_PATH && order?.id && order.method === 'manual_upi' &&
    order.status === 'awaiting_payment' && order.payee === UPI_ID &&
    Number.isSafeInteger(order.amountPaise) && order.amountPaise > 0;
  return <section className="border-t border-sand pt-4 space-y-2 text-sm">
    <h3 className="font-semibold text-base text-midnight">Manual UPI</h3>
    {ready ? <>
      <p>Order {order.id} · Amount due <strong>{formatINR(order.amountPaise / 100)}</strong></p>
      <p>Check the college UPI ID before paying: <strong>{UPI_ID}</strong></p>
      <img src={UPI_QR_PATH} alt="College UPI payment QR code" className="w-44 mx-auto" />
    </> : <p>Payment is disabled. Wait for a saved order and a verified amount before paying.</p>}
    <p>The college must verify payment manually. A screenshot does not confirm payment.</p>
  </section>;
}

const deliveryFields = [
  ['name', 'Full name', 'name'],
  ['phone', 'Phone number', 'tel-national', '[6-9][0-9]{9}', 'Enter a 10-digit Indian mobile number starting with 6–9.'],
  ['house', 'House or flat number', 'address-line1'],
  ['street', 'Street and area', 'address-line2'],
  ['city', 'City', 'address-level2'],
  ['state', 'State', 'address-level1'],
  ['pin', 'PIN code', 'postal-code', '[1-9][0-9]{5}', 'Enter a six-digit PIN code that does not start with zero.'],
  ['landmark', 'Landmark (optional)', 'off'],
  ['instructions', 'Delivery instructions (optional)', 'off'],
];

function DeliveryDetails() {
  const [errors, setErrors] = useState({});
  const [checked, setChecked] = useState(false);

  function checkAddress(event) {
    event.preventDefault();
    const fields = Array.from(event.currentTarget.querySelectorAll('input'));
    const invalid = fields.filter(field => !field.validity.valid);
    const messages = {};
    for (const field of invalid) {
      messages[field.id] = field.dataset.hint || 'Enter ' + field.labels[0].textContent.toLowerCase() + '.';
    }
    setErrors(messages);
    setChecked(!invalid.length);
    invalid[0]?.focus();
  }

  return <form noValidate onSubmit={checkAddress} aria-labelledby="delivery-title"
    className="space-y-4 rounded-2xl border border-sand bg-porcelain p-5 text-sm text-charcoal">
    <h2 id="delivery-title" className="text-xl font-semibold text-midnight">Delivery details</h2>
    <p>Delivery only. Use sample details for this preview. This check stays on this page and does not confirm service in your area.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {deliveryFields.map(([key, label, autocomplete, pattern, hint]) => {
        const id = 'delivery-' + key;
        const optional = key === 'landmark' || key === 'instructions';
        return <div key={key} className="min-w-0">
          <label className="block font-semibold mb-1" htmlFor={id}>{label}</label>
          <input id={id} type={key === 'phone' ? 'tel' : 'text'} autoComplete={autocomplete}
            required={!optional} pattern={pattern || (optional ? undefined : '.*\\S.*')}
            inputMode={pattern ? 'numeric' : 'text'} maxLength={key === 'instructions' ? 300 : 120}
            style={errors[id] ? {outline: '2px solid currentColor'} : undefined}
            data-hint={hint} aria-invalid={!!errors[id]} aria-describedby={hint || errors[id] ? id + '-help' : undefined}
            onChange={() => {
              setChecked(false);
              if (errors[id]) setErrors(previous => ({...previous, [id]: undefined}));
            }}
            className="min-h-11 w-full rounded-lg border border-charcoal bg-white px-3 text-base focus:ring-2 focus:ring-midnight" />
          {(hint || errors[id]) && <p id={id + '-help'} className="mt-1">{errors[id] || hint}</p>}
        </div>;
      })}
    </div>
    <button type="submit" className="button primary min-h-11">Check delivery details</button>
    <p role="status">{checked ? 'Format checked. No order has been placed.' :
      Object.keys(errors).some(key => errors[key]) ? 'Please correct the highlighted delivery details.' : ''}</p>
  </form>;
}

function OrderPreview({draft, demo, allowWhatsApp}) {
  const url = !COD_ONLY && !demo && !PREVIEW && allowWhatsApp && draft.message && !draft.pendingFee
    ? buildWhatsAppUrl(WHATSAPP_NUMBER, draft.message) : '';
  return <section className="min-w-0 rounded-2xl border border-sand bg-porcelain p-5 space-y-4 text-sm text-charcoal wrap-anywhere">
    <h2 className="text-xl font-semibold text-midnight">Order summary</h2>
    <p className="font-semibold">Delivery only</p>
    <div className="rounded-xl bg-ivory p-4 space-y-1">
      <h3 className="font-semibold text-midnight">{paymentLabel}</h3>
      <p>Pay in cash when you receive your delivery. No advance payment is required.</p>
    </div>
    {draft.error ? <p role="alert">{draft.error}</p> : <>
      <dl aria-live="polite" aria-atomic="true" className="space-y-2">
        <div className="flex flex-wrap justify-between gap-2"><dt>Subtotal</dt><dd>{draft.subtotal}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt>Delivery fee</dt><dd>{draft.feeLabel}</dd></div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-sand pt-3 text-base font-semibold text-midnight">
          <dt>Total payable</dt><dd>{draft.payable}</dd>
        </div>
      </dl>
      {draft.pendingFee && <p>The college must confirm the delivery fee before a total is available.</p>}
      <details>
        <summary className="cursor-pointer py-2 font-medium text-midnight">Review WhatsApp message</summary>
        <p className="whitespace-pre-wrap bg-ivory rounded-xl p-3">{draft.message}</p>
      </details>
      <p>Contact details, addresses and personalisation notes are excluded. This draft does not reserve stock or place an order.</p>
    </>}
    {url && url.length <= 2000 ?
      <a href={url} target="_blank" rel="noopener noreferrer" className="button primary">Review in WhatsApp</a> :
      <p className="font-semibold text-midnight">{url ? 'Shorten your cart to open WhatsApp.' :
        'Preview only. Ordering is closed. No payment is due.'}</p>}
    {!COD_ONLY && <ManualUpi />}
  </section>;
}

export default function CartCheckoutPage() {
  return <>
    <Helmet>
      <title>Your cart and delivery details | MRCAS Bazaar</title>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
    <CartContents />
  </>;
}

function CartContents() {
  const {
    cart,
    cartSubtotal,
    settings,
    updateCartQty,
    removeFromCart,
    validateCoupon,
    placeOrder,
    dataMode, backendError,
  } = useStore();
  const [Checkout]=useState(()=>COD_ONLY ? null : lazy(()=>import('./TestCheckout')));
  const payments=!COD_ONLY && import.meta.env.VITE_RAZORPAY_TEST==='true' && !PREVIEW;
  const demo=!COD_ONLY && !payments && dataMode==="demo_store";
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponQuote, setCouponQuote] = useState(null);
  const appliedCoupon = couponQuote?.subtotal === cartSubtotal ? couponQuote.coupon : null;
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const deliveryFee = dataMode === 'supabase' && settings?.deliveryFeeApproved === true ? settings.deliveryFee : null;
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;

  const draft = backendError || dataMode === 'offline' ? {error:'Refresh the catalogue to check stock and prices.'}
    : orderDraft(cart, deliveryFee, discountAmount);
  const preview = <OrderPreview draft={draft} demo={demo}
    allowWhatsApp={dataMode === 'supabase' && settings?.whatsappOrderingEnabled === true} />;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const coupon = await validateCoupon(couponInput.trim(), cartSubtotal);
      setCouponQuote({coupon, subtotal:cartSubtotal});
      showToast(`Coupon ${coupon.code} applied (-${formatINR(coupon.discountAmount)})`);
    } catch (err) {
      setCouponQuote(null);
      showToast(err.message || 'Invalid coupon code', 'error');
    }
  };

  const validateForm = () => {
    const nextErrors = {};
    if (!customerName.trim()) nextErrors.customerName = 'Full name is required.';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) nextErrors.phone = 'Enter a valid 10-digit WhatsApp mobile number.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!address.trim()) nextErrors.address = 'Delivery address is required.';
    if (!/^\d{6}$/.test(pincode.trim())) nextErrors.pincode = 'Enter a valid 6-digit PIN code.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (!demo || draft.error || draft.pendingFee || submitting) return;
    if (!validateForm()) {
      showToast('Please check the highlighted checkout fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const order = await placeOrder({
        customerName,
        phone: phone.replace(/\D/g, '').slice(-10),
        email,
        pickupOnCampus: false,
        address,
        pincode,
        notes,
        couponCode: appliedCoupon?.code || '',
      });

      showToast(`Demo order ${order.orderNumber} saved. No payment was made.`);
      navigate(`/order-confirmation/${order.orderNumber}`);
    } catch (err) {
      showToast(err.message || 'Could not place order. Ensure backend server is running.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if(dataMode==='connecting') return <p role="status" className="p-8">Loading products...</p>;
  if(backendError && !cart.length) return <p role="alert" className="p-8">Catalogue unavailable. Retrying...</p>;
  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="h-16 w-16 rounded-2xl bg-ivory text-midnight flex items-center justify-center mx-auto">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-semibold text-midnight">Your shopping cart is empty</h1>
        <p className="text-sm text-charcoal">
          Explore accessories and home decor made by MRCAS students.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/shop"
            className="px-6 py-3 rounded-xl bg-midnight hover:bg-deep-navy text-white! font-semibold text-sm"
          >
            Browse products
          </Link>
          <Link
            to="/services"
            className="px-6 py-3 rounded-xl border border-sand text-midnight font-semibold text-sm hover:bg-ivory"
          >
            Book a service
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">Your cart</h1>
        {demo && <div className="text-xs font-medium text-charcoal">
          1 Cart &rsaquo; 2 Details &rsaquo; <strong className="text-midnight">3 Demo Payment</strong>
        </div>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Cart Items + Customer Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-porcelain border border-sand rounded-2xl p-5 space-y-4">
            <h2 className="font-semibold text-2xl text-midnight">Items in your cart</h2>
            <div className="divide-y divide-sand">
              {cart.map((item, index) => !item.slug ? <p key={item.cartKey}>Item unavailable. <button onClick={()=>removeFromCart(item.cartKey)}>Remove</button></p> : (
                <div key={item.cartKey} className="py-6 first:pt-0 last:pb-0 flex gap-2 sm:gap-4">
                  <Link
                    to={`/product/${item.slug}`}
                    className="size-16 sm:size-24 rounded-lg overflow-hidden bg-ivory border border-sand shrink-0"
                  >
                    <SmartImage
                      loading={index === 0 ? 'eager' : 'lazy'}
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-contain"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-semibold text-sm sm:text-base text-midnight hover:underline"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartKey)}
                        className="grid size-11 shrink-0 place-items-center rounded-full text-midnight hover:bg-ivory transition-colors"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-xs text-charcoal mt-0.5">
                      {[item.selectedSize, item.selectedColour].filter(Boolean).join(' • ')}
                    </p>
                    {item.personalisationNote && (
                      <p className="text-xs text-midnight mt-0.5">
                        Note: {item.personalisationNote}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-sand rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, item.qty - 1)}
                          className="grid size-11 place-items-center text-midnight hover:bg-ivory"
                          disabled={item.qty<=1} aria-label={`Decrease quantity for ${item.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold text-midnight">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, item.qty + 1)}
                          className="grid size-11 place-items-center text-midnight hover:bg-ivory"
                          disabled={item.qty>=50 || !remainingStock(item,cart)} aria-label={`Increase quantity for ${item.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="font-semibold text-sm text-midnight">
                        {formatINR(item.price * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {COD_ONLY && <DeliveryDetails />}
          {demo && preview}
          {demo && <form
            id="checkout-form"
            onSubmit={handleCheckout}
            className="bg-porcelain border border-sand rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-semibold text-2xl text-midnight">Your details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Full name *
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Divya Lakshmi"
                  className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                />
                {errors.customerName && (
                  <p className="text-xs text-rose-600 mt-1">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Mobile (WhatsApp) *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                />
                {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                />
                {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
              </div>
            </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    Full delivery address *
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Street, Landmark, Madurai"
                    className="w-full px-3.5 py-2 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                  {errors.address && (
                    <p className="text-xs text-rose-600 mt-1">{errors.address}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-charcoal mb-1">
                    PIN code *
                  </label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="625005"
                    className="w-full px-3.5 py-2 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
                  />
                  {errors.pincode && (
                    <p className="text-xs text-rose-600 mt-1">{errors.pincode}</p>
                  )}
                </div>
              </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">
                Order instructions (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery instructions"
                className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
              />
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-semibold">Demo Payment Confirmation Only</p>
                <p>
                  Use sample details only. A demo order is saved for practice. No money is collected.
                </p>
              </div>
            </div>
          </form>}
        </div>

        {/* Right: Order Summary */}
        {payments ? <Suspense fallback={<p role="status">Loading checkout...</p>}><Checkout cart={cart} subtotal={cartSubtotal}/></Suspense> :
        !demo ? <aside className="lg:col-span-5 min-w-0 self-start">{preview}</aside> : <div className="lg:col-span-5">
          <div className="bg-porcelain border border-sand rounded-2xl border-t-2 border-t-gold p-6 sticky top-28 space-y-4">
            <h2 className="font-semibold text-2xl text-midnight">Order summary</h2>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 text-sm">
              {cart.map((item) => (
                <div key={item.cartKey} className="flex justify-between gap-3">
                  <div className="text-charcoal">
                    <span className="font-medium text-midnight">{item.name}</span>
                    <span className="text-xs text-charcoal block">
                      Qty {item.qty}
                      {item.selectedColour ? ` • ${item.selectedColour}` : ''}
                    </span>
                  </div>
                  <span className="font-semibold text-midnight shrink-0">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Input */}
            <div className="pt-2 border-t border-sand">
              <label className="block text-xs font-semibold text-charcoal mb-1.5">
                Coupon code (try PONGAL15 or MRCAS50)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="h-3.5 w-3.5 text-charcoal absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter code"
                    className="w-full pl-8 pr-3 py-2 text-xs border border-sand rounded-xl uppercase focus:outline-none focus:border-charcoal"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 rounded-xl border border-midnight text-midnight hover:bg-ivory text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="border-t border-sand pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-charcoal">
                <span>Subtotal</span>
                <span>{formatINR(cartSubtotal)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span>-{formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-charcoal">
                <span>Delivery fee</span>
                <span>{draft.feeLabel}</span>
              </div>
              <div className="flex justify-between text-lg font-semibold text-midnight pt-2 border-t border-sand">
                <span>Total</span>
                <span>{draft.payable}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || !!draft.error || draft.pendingFee}
              className="w-full py-3.5 rounded-xl bg-midnight hover:bg-deep-navy disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              {submitting ? 'Placing order...' : 'Place demo order'}
            </button>
          </div>
        </div>}
      </div>
    </div>
  );
}
