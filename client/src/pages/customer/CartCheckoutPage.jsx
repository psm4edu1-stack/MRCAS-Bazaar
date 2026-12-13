import { useState } from 'react';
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
  } = useStore();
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
      navigate(`/order-confirmation/${order.orderNumber}`, { state: { order } });
    } catch (err) {
      showToast(err.message || 'Could not place order. Ensure backend server is running.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="h-16 w-16 rounded-2xl bg-navy-50 text-navy-800 flex items-center justify-center mx-auto">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-navy-950">Your shopping cart is empty</h1>
        <p className="text-sm text-slate-600">
          Explore handmade crafts, bangles, sarees, and gifts made by MRCAS students.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/shop"
            className="px-6 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm"
          >
            Browse products
          </Link>
          <Link
            to="/services"
            className="px-6 py-3 rounded-xl border border-slate-200 text-navy-900 font-semibold text-sm hover:bg-slate-50"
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
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-950">Cart &amp; Checkout</h1>
        <div className="text-xs font-medium text-slate-500">
          1 Cart &rsaquo; 2 Details &rsaquo; <strong className="text-navy-900">3 Demo Payment</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Cart Items + Customer Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-base text-navy-950">Items in your cart</h2>
            <div className="divide-y divide-slate-100">
              {cart.map((item) => (
                <div key={item.cartKey} className="py-4 first:pt-0 last:pb-0 flex gap-4">
                  <Link
                    to={`/product/${item.slug}`}
                    className="h-20 w-20 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0"
                  >
                    <SmartImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-semibold text-sm sm:text-base text-navy-950 hover:underline"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartKey)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-500 mt-0.5">
                      {[item.selectedSize, item.selectedColour].filter(Boolean).join(' • ')}
                    </p>
                    {item.personalisationNote && (
                      <p className="text-xs text-navy-800 mt-0.5">
                        Note: {item.personalisationNote}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, item.qty - 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-bold text-navy-950">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, item.qty + 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="font-bold text-sm text-navy-950">
                        {formatINR(item.price * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form
            id="checkout-form"
            onSubmit={handleCheckout}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <h2 className="font-bold text-base text-navy-950">Your details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full name *
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Divya Lakshmi"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                />
                {errors.customerName && (
                  <p className="text-xs text-rose-600 mt-1">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile (WhatsApp) *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                />
                {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                />
                {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Delivery option
              </h3>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  pickupOnCampus
                    ? 'border-navy-800 bg-navy-50/70'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deliveryType"
                    checked={pickupOnCampus}
                    onChange={() => setPickupOnCampus(true)}
                    className="accent-navy-800"
                  />
                  <div>
                    <p className="text-sm font-semibold text-navy-950">Pick up at MRCAS campus</p>
                    <p className="text-xs text-slate-500">CDFT Studio Desk, Thiruparankundram</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-emerald-700">Free</span>
              </label>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  !pickupOnCampus
                    ? 'border-navy-800 bg-navy-50/70'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="deliveryType"
                    checked={!pickupOnCampus}
                    onChange={() => setPickupOnCampus(false)}
                    className="accent-navy-800"
                  />
                  <div>
                    <p className="text-sm font-semibold text-navy-950">Deliver to my address</p>
                    <p className="text-xs text-slate-500">Local courier delivery across Madurai</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-navy-950">{formatINR(deliveryFee)}</span>
              </label>
            </div>

            {!pickupOnCampus && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full delivery address *
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House/Street, Landmark, Madurai"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                  />
                  {errors.address && (
                    <p className="text-xs text-rose-600 mt-1">{errors.address}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PIN code *
                  </label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="625005"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
                  />
                  {errors.pincode && (
                    <p className="text-xs text-rose-600 mt-1">{errors.pincode}</p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Order instructions (optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gift wrap note or preferred pickup time"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
              />
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
              <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-bold">Demo Payment Confirmation Only</p>
                <p>
                  Orders are saved directly to the shared backend store and appear immediately in
                  the Admin Portal (`http://localhost:5174`). No real payment is charged.
                </p>
              </div>
            </div>
          </form>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sticky top-24 space-y-4">
            <h2 className="font-bold text-base text-navy-950">Order summary</h2>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 text-sm">
              {cart.map((item) => (
                <div key={item.cartKey} className="flex justify-between gap-3">
                  <div className="text-slate-700">
                    <span className="font-medium text-navy-950">{item.name}</span>
                    <span className="text-xs text-slate-500 block">
                      Qty {item.qty}
                      {item.selectedColour ? ` • ${item.selectedColour}` : ''}
                    </span>
                  </div>
                  <span className="font-semibold text-navy-950 shrink-0">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Input */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Coupon code (try PONGAL15 or MRCAS50)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter code"
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-xl uppercase focus:outline-none focus:border-navy-700"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 rounded-xl border border-navy-800 text-navy-800 hover:bg-navy-50 text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatINR(cartSubtotal)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({appliedCoupon.code})</span>
                  <span>-{formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>{pickupOnCampus ? 'Campus Pick-up' : 'Delivery fee'}</span>
                <span>{pickupOnCampus ? 'Free' : formatINR(shippingFee)}</span>
              </div>
              <div className="flex justify-between text-lg font-extrabold text-navy-950 pt-2 border-t border-slate-200">
                <span>Total</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-navy-800 hover:bg-navy-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              {submitting ? 'Placing order...' : 'Place demo order'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
