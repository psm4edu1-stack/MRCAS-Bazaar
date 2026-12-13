import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const NAV_ITEMS = [
  { label: 'Home', to: '/', match: (path) => path === '/' },
  {
    label: 'Products',
    to: '/shop',
    match: (path) => path.startsWith('/shop') || path.startsWith('/product'),
  },
  { label: 'Services', to: '/services', match: (path) => path.startsWith('/services') },
  {
    label: 'About',
    to: '/about',
    match: (path) => path.startsWith('/about') || path.startsWith('/makers'),
  },
  { label: 'Track Order', to: '/track-order', match: (path) => path.startsWith('/track-order') },
];

export default function Navbar() {
  const { cartCount, wishlistCount } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
    setDrawerOpen(false);
  };

  return (
    <header
      className={`sticky top-0 bg-white border-b border-slate-200 ${drawerOpen ? 'z-50' : 'z-40'}`}
    >
      {/* Row 1: Header — Logo (Left), Search (Center on Desktop), Wishlist + Cart + Profile (Right) */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
        {/* Left: Hamburger (Mobile) + Logo */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="md:hidden p-1.5 sm:p-2 -ml-1 rounded-lg text-navy-950 hover:bg-slate-100 shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 rounded-lg bg-navy-800 text-white flex items-center justify-center font-bold text-[11px] sm:text-xs md:text-sm tracking-tight shadow-xs">
              MB
            </div>
            <div className="leading-tight">
              <span className="font-bold text-sm sm:text-base md:text-lg text-navy-950 tracking-tight block whitespace-nowrap">
                MRCAS Bazaar
              </span>
              <span className="text-[10px] text-slate-500 hidden sm:block uppercase tracking-wider">
                Made in Madurai
              </span>
            </div>
          </Link>
        </div>

        {/* Center: Search Bar (Desktop & Tablet) */}
        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md mx-4 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search handmade décor, bangles, sarees..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700 focus:bg-white transition-all"
          />
        </form>

        {/* Right: Wishlist, Shopping Cart, User Profile */}
        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <Link
            to="/wishlist"
            className="relative p-1.5 sm:p-2 rounded-xl text-slate-700 hover:bg-navy-50 hover:text-navy-900 transition-colors"
            aria-label="Wishlist"
            title="Wishlist"
          >
            <Heart className="h-4 w-4 sm:h-5 sm:w-5" />
            {wishlistCount > 0 && (
              <span className="absolute top-0 right-0 min-w-[1rem] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative p-1.5 sm:p-2 rounded-xl text-slate-700 hover:bg-navy-50 hover:text-navy-900 transition-colors"
            aria-label="Shopping cart"
            title="Shopping Cart"
          >
            <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
            {cartCount > 0 && (
              <span className="absolute top-0 right-0 min-w-[1rem] h-4 px-1 rounded-full bg-navy-800 text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          <Link
            to="/account"
            className="p-1.5 sm:p-2 rounded-xl text-slate-700 hover:bg-navy-50 hover:text-navy-900 transition-colors"
            aria-label="User profile and account"
            title="Account & Orders"
          >
            <User className="h-4 w-4 sm:h-5 sm:w-5" />
          </Link>
        </div>
      </div>

      {/* Mobile Compact Search Bar Below Header */}
      <div className="md:hidden px-3 pb-2.5">
        <form onSubmit={handleSearch} className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products, crafts, services..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700 focus:bg-white"
          />
        </form>
      </div>

      {/* Row 2: Desktop & Tablet Navigation Bar (Exact 5 Items) */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:block border-t border-slate-100 bg-navy-50/50"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-center gap-8 lg:gap-12">
          {NAV_ITEMS.map((item) => {
            const active = item.match(pathname);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`text-sm font-semibold transition-colors whitespace-nowrap py-2 ${
                  active
                    ? 'text-navy-800 underline underline-offset-8 decoration-2'
                    : 'text-slate-700 hover:text-navy-950'
                }`}
              >
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Mobile Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-72 max-w-[82vw] bg-navy-950 text-white h-full flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/15">
              <div>
                <span className="font-bold text-lg block">MRCAS Bazaar</span>
                <span className="text-[11px] text-navy-100/75">Student Marketplace</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-white/80 hover:bg-white/10"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-col gap-1.5 py-5 flex-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`px-3 py-2.5 rounded-xl text-base font-semibold transition-colors ${
                      active ? 'bg-navy-800 text-white' : 'text-slate-100 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="my-3 border-t border-white/15 pt-3 space-y-1">
                <Link
                  to="/custom-order"
                  onClick={() => setDrawerOpen(false)}
                  className="block px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/10"
                >
                  Custom Order Request
                </Link>
              </div>
            </nav>
          </div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}
    </header>
  );
}
