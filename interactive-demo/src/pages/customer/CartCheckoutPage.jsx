import {DeliveryFields} from '../../../../client/src/pages/customer/DeliveryFields';
import {sellingPrice,orderSummary} from '../../../../shopping.mjs';
import {Guide,LineCheck,SelectAll,useCartSelection} from './Guide';
import {remainingStock} from '../../utils/catalogue';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, ShieldAlert, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/formatters';
import SmartImage from '../../components/common/SmartImage';

export default function CartCheckoutPage() {
  const {cart,updateCartQty,removeFromCart,clearCart}=useStore();
  const selection=useCartSelection(cart);
  const {selected,subtotal:cartSubtotal}=selection;
  const [delivery,setDelivery]=useState({country:'India'});
  const summary=orderSummary(selected,formatINR,delivery);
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
        <button className="underline" onClick={clearCart}>Clear cart</button>
            </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Cart Items + Customer Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-porcelain border border-sand rounded-2xl p-5 space-y-4">
            <h2 className="font-semibold text-2xl text-midnight">Items in your cart</h2>
            <SelectAll selection={selection} count={cart.length}/>
            <div className="divide-y divide-sand">
              {cart.map((item) => !item.slug ? <p key={item.cartKey}><LineCheck item={item} selection={selection}/> Item unavailable. <button onClick={()=>removeFromCart(item.cartKey)}>Remove</button></p> : (
                <div key={item.cartKey} className="cart-line py-6 first:pt-0 last:pb-0 flex gap-2 sm:gap-4">
                  <LineCheck item={item} selection={selection}/>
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
                      {!selection.eligible.has(item.cartKey)&&<strong>Unavailable for ordering. </strong>}
                      {[item.selectedSize, item.selectedColour].filter(Boolean).join(' • ')}
                    </p>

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
                        {formatINR(sellingPrice(item) * item.qty)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <section className="bg-porcelain border border-sand rounded-2xl p-5 space-y-4 text-sm">
            <h2 className="text-xl font-semibold">Delivery details</h2>
            <p>Use sample details only. This demonstration keeps the address in memory and never submits it.</p>
            <DeliveryFields delivery={delivery} setDelivery={setDelivery} preview/>
          </section>
        </div>
        <aside className="lg:col-span-5 p-6 border border-sand rounded-xl self-start space-y-3">
          <h2 className="font-semibold text-xl" aria-live="polite">Selected subtotal {formatINR(cartSubtotal)}</h2>
          {selection.error&&<p role="status">{selection.error}</p>}
          <p>Delivery only</p>
          <p className="font-semibold">Cash on Delivery (COD) only</p>
          <p>₹60 per order in Tamil Nadu · ₹100 elsewhere in India</p>
          {!selection.error&&<div aria-live="polite">
            <p>Shipping charges: {summary.feeLabel}</p>
            <p className="font-semibold">Total payable: {summary.payable}</p>
          </div>}
          {!summary.message&&<p>Complete sample delivery details to review the message.</p>}
          <p>Demonstration only. No order is placed and no payment is due. Cart and wishlist are saved only in this browser.</p>
          <Guide items={selected} request={summary.message} disabled={!!selection.error||!summary.message}/><Guide/>
        </aside>
      </div>
    </div>
  );
}
