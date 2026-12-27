import { Link } from 'react-router-dom';
import { Heart, PackageSearch, ShoppingBag, Sparkles, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import StatusBadge from '../../components/common/StatusBadge';

export default function AccountPage() {
  const { user,saveProfile,logout,bookings,dataMode,myRecentOrders, cartCount, wishlistCount } = useStore();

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
              {user.email}
            </p>
          </div>
        </div>

        <button className="market-action" onClick={logout}>Sign out</button>
      </div>

      <form key={user.id} className="grid sm:grid-cols-3 gap-4 items-end" onSubmit={event=>{
        event.preventDefault();
        saveProfile(Object.fromEntries(new FormData(event.currentTarget)));
      }}>
        <label className="market-label">Full name<input name="name" autoComplete="name" className="market-field" defaultValue={user.name||''} required minLength={2} maxLength={100}/></label>
        <label className="market-label">Mobile number<input name="phone" autoComplete="tel-national" type="tel" className="market-field" pattern="[6-9][0-9]{9}" defaultValue={user.phone||''} required/></label>
        <button className="market-action">Save profile</button>
      </form>
      {/* Quick Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {dataMode==='demo_store' && <Link
          to="/track-order"
          className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
        >
          <PackageSearch className="h-5 w-5 text-midnight" />
          <p className="font-semibold text-sm text-midnight">Track Order</p>
          <p className="text-xs text-charcoal">Order ID + Phone</p>
        </Link>}

        <Link
          to="/wishlist"
          className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
        >
          <Heart className="h-5 w-5 text-rose-600" />
          <p className="font-semibold text-sm text-midnight">Wishlist ({wishlistCount})</p>
          <p className="text-xs text-charcoal">Saved crafts</p>
        </Link>

        <Link
          to="/cart"
          className="bg-porcelain border border-sand rounded-2xl p-4 hover:border-gold hover:shadow-sm transition-colors space-y-2"
        >
          <ShoppingBag className="h-5 w-5 text-midnight" />
          <p className="font-semibold text-sm text-midnight">Cart ({cartCount})</p>
          <p className="text-xs text-charcoal">Review items</p>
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

      <section className="border-t border-sand py-6 space-y-3">
        <h2 className="font-semibold text-lg">Service requests</h2>
        {!bookings.length && <p>No requests saved to this account.</p>}
        {bookings.map(b=><p key={b.id} className="break-words">{b.serviceName} &middot; {b.eventDate} {b.timeSlot} IST &middot; {b.status}<small className="block break-all">{b.bookingNumber}</small></p>)}
      </section>
      {dataMode==='demo_store' &&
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
      </div>}
    </div>
  );
}
