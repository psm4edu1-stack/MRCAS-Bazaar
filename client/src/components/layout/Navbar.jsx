import Announcement from './Announcement';
﻿import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Shop', to: '/shop' },
  { label: 'Services', to: '/services' },
  { label: 'Contact', to: '/contact' },
];

export default function Navbar({ activePath, headerRef }) {
  const { dataMode,cartCount, wishlistCount } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(()=>{
    if (!drawerOpen) return;
    const trigger = document.activeElement;
    const close = document.querySelector('[aria-label="Close navigation menu"]');
    close?.focus();
    const escape = e => { if(e.key==='Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', escape);
    return ()=>{
      document.removeEventListener('keydown', escape);
      trigger?.focus({preventScroll:true});
    };
  },[drawerOpen]);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  useEffect(() => {
    if (pathname.startsWith('/shop')) {
      setSearchQuery(new URLSearchParams(search).get('q') || '');
    }
  }, [pathname, search]);
  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
    setDrawerOpen(false);
  };

  const renderDesktopNavLink = (item, compact = false) => {
    const active = item.to === activePath;
    const className = `group relative bg-transparent text-[13px] font-medium tracking-[0.02em] transition-colors whitespace-nowrap ${
      compact ? 'py-1.5' : 'py-2'
    } outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique rounded-sm ${
      active ? 'text-midnight' : 'text-midnight hover:text-midnight'
    }`;

    const content = (
      <>
        {item.label}
        {active && (
          <span className="nav-indicator absolute left-1/2 -translate-x-1/2 bottom-0 h-[1.5px] w-5 rounded-full bg-gold" aria-hidden="true" />
        )}
      </>
    );

    return (
      <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={className}>
        {content}
      </Link>
    );
  };

  return (
    <header
      ref={headerRef}
      className={`campaign-brand text-midnight sticky top-0 z-40 bg-porcelain border-b border-soft-sand ${drawerOpen ? 'z-50' : ''}`}
    >
      <div className="bazaar"><Announcement /></div>
      <div className="navbar-row max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-3 xl:gap-x-6">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="md:hidden p-2 -ml-1 rounded-md text-midnight hover:bg-cocoa/5 transition-colors shrink-0 outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique"
            aria-expanded={drawerOpen} aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            to="/"
            className="flex items-center min-w-0 outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-antique rounded-sm"
            aria-label="MRCAS Bazaar home"
          >
            <img
              src="/brand/mrcas-bazaar-logo-full.webp"
              alt="MRCAS Bazaar - From the House of Manikam Ramaswami College of Arts and Science"
              width="2301"
              height="888"
              className="h-[clamp(2.75rem,12vw,3.25rem)] w-auto max-w-full object-contain lg:h-16 xl:h-[68px]"
            />
          </Link>
        </div>

        {/* Single-row primary navigation on lg+ (keeps header compact with the full logo) */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 xl:gap-8 shrink-0">
          {NAV_ITEMS.map((item) => renderDesktopNavLink(item))}
        </nav>

        <form role="search" onSubmit={handleSearch} className="navbar-search relative order-last w-full min-w-0 md:order-none md:flex-1 md:max-w-[290px]">
          <Search aria-hidden="true" size={18} strokeWidth={1.65}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-midnight/70" />
          <input type="search" enterKeyHint="search" aria-label="Search for products"
            value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
            placeholder="Search for products..."
            className="h-11 w-full rounded-full border border-gold/50 bg-white pl-10 pr-3 text-base text-midnight placeholder:text-[13px] placeholder:text-midnight/65 focus:border-gold md:h-11 md:text-sm" />
        </form>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 pr-0.5">
          <Link
            to="/wishlist"
            className="relative inline-flex items-center justify-center w-10 h-10 p-2 rounded-md text-midnight/80 hover:text-midnight hover:bg-cocoa/5 transition-colors outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique"
            aria-label={`Wishlist ${wishlistCount}`}
            title="Wishlist"
          >
            <Heart className="h-[20px] w-[20px]" strokeWidth={1.75} />
            <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[19px] h-[19px] px-1 rounded-full bg-[#532b40] text-white text-[10px] font-bold leading-none tabular-nums border-2 border-white shadow-sm pointer-events-none">
              {wishlistCount}
            </span>
          </Link>

          <Link
            to="/cart"
            className="relative inline-flex items-center justify-center w-10 h-10 p-2 rounded-md text-midnight/80 hover:text-midnight hover:bg-cocoa/5 transition-colors outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique"
            aria-label={`Shopping cart ${cartCount}`}
            title="Shopping cart"
          >
            <ShoppingBag className="h-[20px] w-[20px]" strokeWidth={1.75} />
            <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[19px] h-[19px] px-1 rounded-full bg-[#532b40] text-white text-[10px] font-bold leading-none tabular-nums border-2 border-white shadow-sm pointer-events-none">
              {cartCount}
            </span>
          </Link>

          <Link
            to="/account"
            className="inline-flex items-center justify-center w-10 h-10 p-2 rounded-md text-midnight/80 hover:text-midnight hover:bg-cocoa/5 transition-colors outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique"
            aria-label="User profile and account"
            title="Account & orders"
          >
            <User className="h-[20px] w-[20px]" strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      {/* Compact secondary nav row strictly for tablet (md to lg-1) to avoid crowding */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:block lg:hidden border-t border-soft-sand"
      >
        <div className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-center gap-8">
          {NAV_ITEMS.map((item) => renderDesktopNavLink(item, true))}
        </div>
      </nav>

      {/* Mobile Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-[18rem] max-w-[84vw] bg-midnight text-beige h-full flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-white/15">
              <img
                src="/brand/mrcas-bazaar-logo-full.webp"
                alt="MRCAS Bazaar"
                className="h-14 w-auto object-contain bg-porcelain p-1"
              />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-md text-white/80 hover:bg-white/10 outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="py-5 space-y-1 flex-1 overflow-y-auto" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const active = item.to === activePath;
                const mobileClass = `relative block px-3 py-3 rounded-md text-sm font-medium transition-colors outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-antique ${
                  active ? 'bg-cobalt text-white' : 'text-soft-sand hover:bg-white/5 hover:text-white'
                }`;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setDrawerOpen(false)}
                    className={mobileClass}
                  >
                    {item.label}
                    {active && <span aria-hidden="true" className="nav-indicator absolute left-3 bottom-1 h-[1.5px] w-5 rounded-full bg-gold" />}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-white/15 space-y-1">
              <Link
                to="/track-order"
                onClick={() => setDrawerOpen(false)}
                className="block text-sm text-soft-sand hover:text-white px-3 py-2.5 rounded-md hover:bg-white/5"
              >
                Track Order
              </Link>
              <Link
                to="/account"
                onClick={() => setDrawerOpen(false)}
                className="block text-sm text-soft-sand hover:text-white px-3 py-2.5 rounded-md hover:bg-white/5"
              >
                My Account
              </Link>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu overlay"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}
    </header>
  );
}
