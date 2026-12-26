import { supabase } from '../../services/supabaseClient';
import { useToast } from '../../context/ToastContext';
import { Link } from 'react-router-dom';
import { Heart, PackageSearch, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';

export default function AccountPage() {
  const {
    myRecentOrders,
    cartCount,
    wishlistCount,
    purchasesDisabled,
    submissionsDisabled,
    stagingPreview,
  } = useStore();

  const { showToast } = useToast();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-y border-gold py-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-midnight text-white flex items-center justify-center">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-midnight">Your Bazaar account</h1>
            <p className="text-xs sm:text-sm text-charcoal">
              {purchasesDisabled || submissionsDisabled
                ? 'Signed in for the private staging preview. Ordering and submissions are currently disabled.'
                : 'Manage your saved items, cart, and order tracking.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button type="button" className="underline text-sm font-medium" onClick={async () => { const { error } = await supabase.auth.signOut(); if (error) showToast(error.message, 'error'); }}>Log out</button>
          {!purchasesDisabled && (
            <Link
              to="/track-order"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-midnight hover:bg-deep-navy text-white text-sm font-semibold"
            >
              <PackageSearch className="h-4 w-4" /> Track an Order
            </Link>
          )}
        </div>
      </div>

      {purchasesDisabled || submissionsDisabled ? (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 text-sm text-amber-900 space-y-2">
          <p className="font-semibold">Preview Mode Active</p>
          <p>
            Checkout, payments, order tracking, custom orders, and service bookings are disabled
            during this college staging preview. You can browse the{' '}
            <Link to="/shop" className="underline font-semibold">
              product collection
            </Link>{' '}
            and{' '}
            <Link to="/services" className="underline font-semibold">
              services showcase
            </Link>{' '}
            in read-only mode.
          </p>
        </div>
      ) : (
        <>
          {/* Quick Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Link
              to="/track-order"
              className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
            >
              <PackageSearch className="h-5 w-5 text-midnight" />
              <p className="font-semibold text-sm text-midnight">Track Order</p>
              <p className="text-xs text-charcoal">Order ID + Phone</p>
            </Link>

            {!stagingPreview && (
              <Link
                to="/wishlist"
                className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
              >
                <Heart className="h-5 w-5 text-rose-600" />
                <p className="font-semibold text-sm text-midnight">Wishlist ({wishlistCount})</p>
                <p className="text-xs text-charcoal">Saved crafts</p>
              </Link>
            )}

            <Link
              to="/cart"
              className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
            >
              <ShoppingBag className="h-5 w-5 text-midnight" />
              <p className="font-semibold text-sm text-midnight">Cart ({cartCount})</p>
              <p className="text-xs text-charcoal">Review &amp; checkout</p>
            </Link>

            <Link
              to="/custom-order"
              className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
            >
              <Sparkles className="h-5 w-5 text-amber-600" />
              <p className="font-semibold text-sm text-midnight">Custom Order</p>
              <p className="text-xs text-charcoal">Request bespoke piece</p>
            </Link>
          </div>

          {/* Orders Placed From This Browser */}
          <div className="bg-porcelain border border-sand rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base text-midnight">Your Recent Orders</h2>
              <Link to="/track-order" className="text-xs font-semibold text-midnight hover:underline">
                Lookup by Order ID
              </Link>
            </div>

            {myRecentOrders.length === 0 ? (
              <p className="text-sm text-charcoal">
                No orders placed in this session yet. Already have an Order ID? Use{' '}
                <Link to="/track-order" className="text-midnight font-semibold underline">
                  Track Order
                </Link>
                .
              </p>
            ) : (
              <div className="divide-y divide-sand">
                {myRecentOrders.map((ord) => (
                  <div
                    key={ord.orderNumber}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <Link
                        to={`/track-order?order=${encodeURIComponent(ord.orderNumber)}&phone=${encodeURIComponent(ord.phone)}`}
                        className="font-mono font-semibold text-midnight hover:underline"
                      >
                        {ord.orderNumber}
                      </Link>
                      <p className="text-xs text-charcoal">{formatINR(ord.total)}</p>
                    </div>
                    <StatusBadge label={ord.orderStatus} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
