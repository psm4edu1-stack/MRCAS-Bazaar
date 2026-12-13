import { Link } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import SmartImage from '../common/SmartImage';
import { formatINR } from '../../utils/formatters';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const { showToast } = useToast();
  const wishlisted = isWishlisted(product.id);

  const isService = product.type === 'service';
  const isOutOfStock = product.type === 'ready' && Number(product.stockQty) <= 0;

  let badgeLabel = 'Ready to ship';
  let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (isService) {
    badgeLabel = 'Bookable Service';
    badgeClass = 'bg-navy-50 text-navy-800 border-navy-100';
  } else if (isOutOfStock) {
    badgeLabel = 'Made to order';
    badgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (product.customisable || product.type === 'custom') {
    badgeLabel = 'Customisable';
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
  }

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, { qty: 1 });
    showToast(`Added "${product.name}" to cart`);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
    showToast(wishlisted ? `Removed from wishlist` : `Saved "${product.name}" to wishlist`);
  };

  return (
    <div className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-md hover:border-navy-700/40 transition-all flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative aspect-square overflow-hidden bg-slate-100">
        <SmartImage
          src={product.image}
          alt={product.name}
          fallbackLabel={product.category}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <span
          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}
        >
          {badgeLabel}
        </span>
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-white/90 hover:bg-white shadow-xs flex items-center justify-center transition-colors"
        >
          <Heart
            className={`h-4 w-4 ${wishlisted ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`}
          />
        </button>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <Link to={`/product/${product.slug}`}>
            <h3 className="font-semibold text-sm sm:text-base text-slate-900 group-hover:text-navy-800 line-clamp-2">
              {product.name}
            </h3>
          </Link>
          <p className="text-xs text-slate-500 mt-1">
            Made by {product.makerName}, {product.makerDept}
          </p>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div>
            <span className="font-bold text-base text-navy-950">{formatINR(product.price)}</span>
            {isService && <span className="text-[11px] text-slate-500 ml-1">onwards</span>}
          </div>

          {isService ? (
            <Link
              to={`/services?service=${encodeURIComponent(product.subcategory || product.name)}`}
              className="px-3 py-1.5 rounded-lg bg-navy-50 text-navy-800 hover:bg-navy-800 hover:text-white text-xs font-semibold transition-colors"
            >
              Book slot
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-white text-xs font-semibold transition-colors"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
