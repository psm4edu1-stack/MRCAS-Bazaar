import {sellingPrice} from '../../../../shopping.mjs';
import {Guide,LineCheck,SelectAll,useCartSelection} from './Guide';
import {remainingStock, stockLimit} from '../../utils/catalogue';
import {apiRequest} from '../../services/apiClient';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShieldAlert, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';
import { PREVIEW, SITE_URL, WHATSAPP_NUMBER } from '../../config/constants';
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
  ['street', 'Street', 'address-line2'],
  ['area', 'Area', 'address-line3'],
  ['city', 'City', 'address-level2'],
  ['state', 'State', 'address-level1'],
  ['pin', 'PIN code', 'postal-code', '[1-9][0-9]{5}', 'Enter a six-digit PIN code that does not start with zero.'],
  ['landmark', 'Landmark (optional)', 'off'],
  ['instructions', 'Delivery instructions (optional)', 'off'],
];

function DeliveryDetails({selected,user,dataMode,onAvailability}) {
  const [available,setAvailable]=useState(false);
  const [saved,setSaved]=useState(null);
  const [quote,setQuote]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  const formRef=useRef(null);
  const {reload}=useStore();
  const navigate=useNavigate();
  useEffect(()=>{
    onAvailability(false);
    if(!user||PREVIEW||dataMode!=='supabase')return;
    let mounted=true;
    apiRequest('/customer/checkout').then(async result=>{
      if(!mounted||!result.available)return;
      const {address}=await apiRequest('/customer/delivery-address');
      if(mounted){setSaved(address);setAvailable(true);onAvailability(true)}
    }).catch(()=>{if(mounted)setAvailable(false)});
    return ()=>{mounted=false};
  },[user?.id,dataMode]);
  async function submit(path,body,method='POST'){
    return apiRequest('/customer/'+path,{method,body:JSON.stringify(body)});
  }
  async function confirm(){
    if(!quote||lock.current)return;
    lock.current=true;setBusy(true);
    try{
      const result=await submit('orders',{...quote.request,expectedPaise:quote.totalPaise});
      await reload();
      navigate('/order-confirmation/'+encodeURIComponent(result.order.orderNumber),{replace:true});
    }catch(err){
      if([400,401,409,422,503].includes(err.status))setQuote(null);
      setNotice(err.status?err.message:'Confirmation unavailable. Check order history before retrying the same request.');
    }finally{lock.current=false;setBusy(false)}
  }
  async function removeAddress(){
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{
      await submit('delivery-address',{},'DELETE');
      setSaved(null);formRef.current.reset();setQuote(null);setNotice('Saved address removed.');
    }catch{setNotice('Could not remove the address.')}
    finally{lock.current=false;setBusy(false)}
  }
  const [errors, setErrors] = useState({});
  const [checked, setChecked] = useState(false);

  async function checkAddress(event) {
    event.preventDefault();
    if(quote||busy)return;
    const fields = Array.from(event.currentTarget.querySelectorAll('input:not([type=checkbox])'));
    const invalid = fields.filter(field => !field.validity.valid);
    const messages = {};
    for (const field of invalid) {
      messages[field.id] = field.dataset.hint || 'Enter ' + field.labels[0].textContent.toLowerCase() + '.';
    }
    setErrors(messages);
    setChecked(!invalid.length);
    invalid[0]?.focus();
    if(invalid.length||!available||lock.current)return;
    const delivery=Object.fromEntries(fields.map(input=>[input.name,input.value.trim()]));
    const lines=selected.map(({cartKey,qty})=>({id:cartKey,qty}));
    const request={delivery,lines,requestId:crypto.randomUUID()};
    lock.current=true;setBusy(true);setNotice('');
    try{
      const amounts=await submit('orders/quote',request);
      if(formRef.current?.querySelector('[name=saveAddress]')?.checked){
        await submit('delivery-address',delivery,'PUT');setSaved(delivery);
      }
      setQuote({...amounts,request});
    }catch(err){setQuote(null);setNotice(err.message)}
    finally{lock.current=false;setBusy(false)}
  }

  if(!available)return null;
  return <form ref={formRef} noValidate onSubmit={checkAddress} aria-labelledby="delivery-title"
    className="space-y-4 rounded-2xl border border-sand bg-porcelain p-5 text-sm text-charcoal">
    <h2 id="delivery-title" className="text-xl font-semibold text-midnight">Delivery details</h2>
    <p>Delivery only. Review the delivery fee and total before confirming.</p>
    {saved&&<button type="button" disabled={busy} onClick={removeAddress}>Remove saved address</button>}
    <div className="grid gap-4 sm:grid-cols-2">
      {deliveryFields.map(([key, label, autocomplete, pattern, hint]) => {
        const id = 'delivery-' + key;
        const optional = key === 'landmark' || key === 'instructions';
        return <div key={key} className="min-w-0">
          <label className="block font-semibold mb-1" htmlFor={id}>{label}</label>
          <input id={id} name={key} disabled={busy||!!quote} defaultValue={saved?.[key]??''} type={key === 'phone' ? 'tel' : 'text'} autoComplete={autocomplete}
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
    <label><input type="checkbox" name="saveAddress" disabled={busy||!!quote}/> Save this address to my account</label>
    {notice&&<p role="alert">{notice}</p>}
    {quote?<div className="space-y-3">
      <p>Products {formatINR(quote.subtotalPaise/100)}</p>
      <p>Delivery fee {formatINR(quote.shippingPaise/100)}</p>
      <strong>Pay {formatINR(quote.totalPaise/100)} in cash on delivery</strong>
      <button type="button" disabled={busy} onClick={()=>{setQuote(null);setNotice('')}}>Edit details</button>
      <button type="button" className="button primary min-h-11" disabled={busy} onClick={confirm}>Confirm COD order</button>
    </div>:<button type="submit" disabled={busy} className="button primary min-h-11">Check delivery details</button>}
    <p role="status">{checked ? 'Delivery details checked.' :
      Object.keys(errors).some(key => errors[key]) ? 'Please correct the highlighted delivery details.' : ''}</p>
  </form>;
}

function OrderPreview({cart,cartSubtotal,draft, demo, whatsappNumber,active}) {
  const cleanWa=String(whatsappNumber||'').replace(/[^\d]/g,'');
  const url = !demo && !PREVIEW && /^[1-9]\d{7,14}$/.test(cleanWa) && draft.message
    ? buildWhatsAppUrl(cleanWa, draft.message) : '';
  return <section className="min-w-0 rounded-2xl border border-sand bg-porcelain p-5 space-y-4 text-sm text-charcoal wrap-anywhere">
    <h2 className="text-xl font-semibold text-midnight">Order summary</h2>
    <p className="font-semibold">Delivery only</p>
    <div className="rounded-xl bg-ivory p-4 space-y-1">
      <h3 className="font-semibold text-midnight">{paymentLabel}</h3>
      <p>Pay in cash when you receive your delivery. No advance payment, UPI or online payment is required.</p>
    </div>
    {draft.error ? <>
      <p>Selected subtotal {formatINR(cartSubtotal)}</p>
      <p role="status">{draft.error}</p>
      <Guide items={cart} disabled/><Guide/>
    </> : <>
      <ul className="space-y-2">{cart.map(item=><li key={item.cartKey}>
        <strong>{[item.name,item.selectedSize,item.selectedColour].filter(Boolean).join(' / ')}</strong>
        <div>{item.qty} &times; {formatINR(item.price)} = {formatINR(item.price*item.qty)}</div>
      </li>)}</ul>
      <dl aria-live="polite" aria-atomic="true" className="space-y-2">
        <div className="flex flex-wrap justify-between gap-2"><dt>Selected subtotal</dt><dd>{draft.subtotal}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt>Delivery fee</dt><dd>{draft.feeLabel}</dd></div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-sand pt-3 text-base font-semibold text-midnight">
          <dt>Total payable</dt><dd>{draft.payable}</dd>
        </div>
      </dl>
      {draft.pendingFee && <p>{active?'Check the delivery details for the final total.':'Delivery details will be announced soon'}</p>}
      <Guide items={cart}/><Guide/>
      <p>Opening WhatsApp does not place an order or deduct stock. Our team confirms availability before recording your COD order.</p>
    </>}
    {url && url.length <= 2000 ?
      <a href={url} target="_blank" rel="noopener noreferrer" className="button primary">Order on WhatsApp</a> :
      <p className="font-semibold text-midnight">{url ? 'Shorten your cart to open WhatsApp.' :
        active?'Review the final amount before confirming your COD order.':'Website checkout is awaiting delivery fee approval. Use Order via WhatsApp to copy your order draft.'}</p>}
  </section>;
}

export default function CartCheckoutPage() {
  const {
    cart,
    settings,user,
    updateCartQty,
    removeFromCart,
    validateCoupon,
    placeOrder,
    dataMode, backendError,
  } = useStore();
  const selection=useCartSelection(cart);
  const {selected,subtotal:cartSubtotal}=selection;
  const demo=false;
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
    : selection.error ? {error:selection.error} : orderDraft(selected, deliveryFee, discountAmount);
  const [active,setActive]=useState(false);
  const preview = <OrderPreview active={active&&!draft.error} cart={selected} cartSubtotal={cartSubtotal} draft={draft} demo={demo}
    whatsappNumber={settings?.whatsappOrderingEnabled===true?(settings.whatsappNumber||WHATSAPP_NUMBER):''} />;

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
    if (!demo || selected.length!==cart.length || draft.error || draft.pendingFee || submitting) return;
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
        <h1 className="text-2xl font-semibold text-midnight">Your shopping cart is empty</h1><Guide/>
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
    <div className="shopping-cart max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-8">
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
            <SelectAll selection={selection} count={cart.length}/>
            <div className="divide-y divide-sand">
              {cart.map((item, index) => !item.slug ? <p key={item.cartKey}><LineCheck item={item} selection={selection}/> Item unavailable. <button onClick={()=>removeFromCart(item.cartKey)}>Remove</button></p> : (
                <div key={item.cartKey} className="cart-line py-6 first:pt-0 last:pb-0 flex gap-2 sm:gap-4">
                  <LineCheck item={item} selection={selection}/>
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
                      {!selection.eligible.has(item.cartKey)&&<strong>Unavailable for ordering. </strong>}
                      {[item.selectedSize, item.selectedColour].filter(Boolean).join(' • ')}
                    </p>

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
                        {formatINR(sellingPrice(item) * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {COD_ONLY && !draft.error && <DeliveryDetails onAvailability={setActive} user={user} dataMode={dataMode} selected={selected}
            key={JSON.stringify([user?.id,dataMode,selected.map(i=>[i.cartKey,i.qty,i.price])])}/>}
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
        <aside className="lg:col-span-5 min-w-0 self-start">{preview}</aside>
      </div>
    </div>
  );
}
