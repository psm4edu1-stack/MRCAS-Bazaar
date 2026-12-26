import { Link } from 'react-router-dom';
import { Grid, Heart, Home, ShoppingBag, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export default function MobileBottomNav({ activePath }) {
  const { cartCount, wishlistCount, purchasesDisabled, stagingPreview } = useStore();

  const items = [
    { label: 'Home', to: '/', icon: Home },
    { label: 'Categories', to: '/shop', icon: Grid },
    ...(!stagingPreview ? [{ label: 'Wishlist', to: '/wishlist', icon: Heart, badge: wishlistCount }] : []),
    ...(!purchasesDisabled ? [{ label: 'Cart', to: '/cart', icon: ShoppingBag, badge: cartCount }] : []),
    { label: 'Account', to: '/account', icon: User },
  ];

  const gridCols =
    items.length === 3 ? 'grid-cols-3' : items.length === 4 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-porcelain/95 backdrop-blur border-t border-sand pb-[env(safe-area-inset-bottom)]"
    >
      <div className={`grid ${gridCols} h-16`}>
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={activePath === item.to ? 'page' : undefined}
              className={
                `relative flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] tracking-tight font-medium transition-colors ${
                  activePath === item.to ? 'text-cobalt font-semibold' : 'text-charcoal hover:text-midnight'
                }`
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[1rem] h-4 px-1 rounded-full bg-crimson text-white text-[9px] font-semibold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="px-0.5">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
