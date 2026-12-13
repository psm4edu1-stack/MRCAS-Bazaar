import { Link } from 'react-router-dom';
import { Heart, PackageSearch, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';

export default function AccountPage() {
  const { myRecentOrders, cartCount, wishlistCount } = useStore();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-navy-800 text-white flex items-center justify-center">
            <User className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-navy-950">Guest &amp; Student Hub</h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Checkout requires no customer login. Manage your saved items, cart, and order tracking here.
            </p>
          </div>
        </div>

        <Link
          to="/track-order"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
        >
          <PackageSearch className="h-4 w-4" /> Track an Order
        </Link>
      </div>

      {/* Quick Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link
          to="/track-order"
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-navy-700/50 transition-colors space-y-2"
        >
          <PackageSearch className="h-5 w-5 text-navy-800" />
          <p className="font-bold text-sm text-navy-950">Track Order</p>
          <p className="text-xs text-slate-500">Order ID + Phone</p>
        </Link>

        <Link
          to="/wishlist"
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-navy-700/50 transition-colors space-y-2"
        >
          <Heart className="h-5 w-5 text-rose-600" />
          <p className="font-bold text-sm text-navy-950">Wishlist ({wishlistCount})</p>
          <p className="text-xs text-slate-500">Saved crafts</p>
        </Link>

        <Link
          to="/cart"
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-navy-700/50 transition-colors space-y-2"
        >
          <ShoppingBag className="h-5 w-5 text-navy-800" />
          <p className="font-bold text-sm text-navy-950">Cart ({cartCount})</p>
          <p className="text-xs text-slate-500">Review &amp; checkout</p>
        </Link>

        <Link
          to="/custom-order"
          className="bg-white border border-slate-200 rounded-2xl p-4 hover:border-navy-700/50 transition-colors space-y-2"
        >
          <Sparkles className="h-5 w-5 text-amber-600" />
          <p className="font-bold text-sm text-navy-950">Custom Order</p>
          <p className="text-xs text-slate-500">Request bespoke piece</p>
        </Link>
      </div>

      {/* Orders Placed From This Browser */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-navy-950">Your Recent Orders</h2>
          <Link to="/track-order" className="text-xs font-semibold text-navy-800 hover:underline">
            Lookup by Order ID
          </Link>
        </div>

        {myRecentOrders.length === 0 ? (
          <p className="text-sm text-slate-500">
            No orders placed in this session yet. Already have an Order ID? Use{' '}
            <Link to="/track-order" className="text-navy-800 font-semibold underline">
              Track Order
            </Link>
            .
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myRecentOrders.map((ord) => (
              <div
                key={ord.orderNumber}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <Link
                    to={`/track-order?order=${encodeURIComponent(ord.orderNumber)}&phone=${encodeURIComponent(ord.phone)}`}
                    className="font-mono font-bold text-navy-950 hover:underline"
                  >
                    {ord.orderNumber}
                  </Link>
                  <p className="text-xs text-slate-500">{formatINR(ord.total)}</p>
                </div>
                <StatusBadge label={ord.orderStatus} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
