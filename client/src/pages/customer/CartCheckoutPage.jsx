import {remainingStock} from '../../utils/catalogue';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShieldAlert, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/formatters';
import SmartImage from '../../components/common/SmartImage';

export default function CartCheckoutPage() {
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
  const [Checkout]=useState(()=>lazy(()=>import('./TestCheckout')));
  const payments=import.meta.env.VITE_RAZORPAY_TEST==='true' && import.meta.env.VITE_READ_ONLY_PREVIEW!=='true';
  const demo=!payments && dataMode==="demo_store";
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pickupOnCampus, setPickupOnCampus] = useState(true);
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const deliveryFee = Number(settings?.deliveryFee ?? 60);
  const shippingFee = pickupOnCampus ? 0 : deliveryFee;
  const discountAmount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;
  const total = Math.max(0, cartSubtotal - discountAmount) + shippingFee;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const coupon = await validateCoupon(couponInput.trim(), cartSubtotal);
      setAppliedCoupon(coupon);
      showToast(`Coupon ${coupon.code} applied (-${formatINR(coupon.discountAmount)})`);
    } catch (err) {
      setAppliedCoupon(null);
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
    if (!pickupOnCampus) {
      if (!address.trim()) nextErrors.address = 'Delivery address is required.';
      if (!/^\d{6}$/.test(pincode.trim())) nextErrors.pincode = 'Enter a valid 6-digit PIN code.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;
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
        pickupOnCampus,
        address,
        pincode,
        notes,
        couponCode: appliedCoupon?.code || '',
      });

      showToast(`Order ${order.orderNumber} placed!`);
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
              {cart.map((item) => !item.slug ? <p key={item.cartKey}>Item unavailable. <button onClick={()=>removeFromCart(item.cartKey)}>Remove</button></p> : (
                <div key={item.cartKey} className="py-6 first:pt-0 last:pb-0 flex gap-2 sm:gap-4">
                  <Link
                    to={`/product/${item.slug}`}
                    className="size-16 sm:size-24 rounded-lg overflow-hidden bg-ivory border border-sand shrink-0"
                  >
                    <SmartImage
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
                          disabled={item.qty<=1} aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold text-midnight">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, item.qty + 1)}
                          className="grid size-11 place-items-center text-midnight hover:bg-ivory"
                          disabled={item.qty>=50 || !remainingStock(item,cart)} aria-label="Increase quantity"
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

            <div className="space-y-2.5 pt-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal">
                Delivery option
              </h3>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  pickupOnCampus
                    ? 'border-midnight bg-ivory/70'
                    : 'border-sand hover:border-sand'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deliveryType"
                    checked={pickupOnCampus}
                    onChange={() => setPickupOnCampus(true)}
                    className="accent-midnight"
                  />
                  <div>
                    <p className="text-sm font-semibold text-midnight">Pick up at MRCAS campus</p>
                    <p className="text-xs text-charcoal">CDFT Studio Desk, Thiruparankundram</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-emerald-700">Free</span>
              </label>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  !pickupOnCampus
                    ? 'border-midnight bg-ivory/70'
                    : 'border-sand hover:border-sand'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deliveryType"
                    checked={!pickupOnCampus}
                    onChange={() => setPickupOnCampus(false)}
                    className="accent-midnight"
                  />
                  <div>
                    <p className="text-sm font-semibold text-midnight">Deliver to my address</p>
                    <p className="text-xs text-charcoal">Local courier delivery across Madurai</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-midnight">{formatINR(deliveryFee)}</span>
              </label>
            </div>

            {!pickupOnCampus && (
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
            )}

            <div>
              <label className="block text-xs font-semibold text-charcoal mb-1">
                Order instructions (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gift wrap note or preferred pickup time"
                className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-charcoal"
              />
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-semibold">Demo Payment Confirmation Only</p>
                <p>
                  Orders are saved directly to the shared backend store and appear immediately in
                  the Admin Portal (`http://localhost:5174`). No real payment is charged.
                </p>
              </div>
            </div>
          </form>}
        </div>

        {/* Right: Order Summary */}
        {payments ? <Suspense fallback={<p role="status">Loading checkout...</p>}><Checkout cart={cart} subtotal={cartSubtotal}/></Suspense> :
        !demo ? <aside className="lg:col-span-5 p-6 border border-sand rounded-xl self-start"><h2 className="font-semibold text-xl">Subtotal {formatINR(cartSubtotal)}</h2><p>Total {formatINR(cartSubtotal)}. Saved to your account. Checkout is disabled for this demonstration.</p></aside> : <div className="lg:col-span-5">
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
                <span>{pickupOnCampus ? 'Campus Pick-up' : 'Delivery fee'}</span>
                <span>{pickupOnCampus ? 'Free' : formatINR(shippingFee)}</span>
              </div>
              <div className="flex justify-between text-lg font-semibold text-midnight pt-2 border-t border-sand">
                <span>Total</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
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
