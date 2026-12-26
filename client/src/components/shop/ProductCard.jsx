import { Link } from 'react-router-dom';
import { Heart, ShoppingCart } from 'lucide-react';
import SmartImage from '../common/SmartImage';
import { formatINR } from '../../utils/formatters';
import { useStore } from '../../context/StoreContext';

export function WishlistButton({ product }) {
  const { toggleWishlist, isWishlisted } = useStore();
  const wishlisted = isWishlisted(product.id);

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <button
      type="button"
      onClick={handleWishlist}
      aria-pressed={wishlisted}
      aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
      className="absolute top-1.5 right-1.5 h-10 w-10 rounded-full bg-porcelain/95 hover:bg-porcelain shadow-sm flex items-center justify-center transition-colors border border-sand"
    >
      <Heart className={`h-4 w-4 ${wishlisted ? 'fill-crimson text-crimson' : 'text-charcoal'}`} />
    </button>
  );
}

export default function ProductCard({ product }) {
  const { addToCart, makers, purchasesDisabled, submissionsDisabled, stagingPreview } = useStore();

  const maker = makers.find((m) => m.id === product.makerId && m.consentGiven === true);
  const isService = product.type === 'service';
  const isOutOfStock = product.type === 'ready' && Number(product.stockQty) <= 0;

  let badgeLabel = 'Ready to ship';
  let badgeClass = 'bg-porcelain text-midnight border-sand';
  if (isService) {
    badgeLabel = 'Bookable Service';
    badgeClass = 'bg-porcelain text-midnight border-sand';
  } else if (isOutOfStock) {
    badgeLabel = 'Out of stock';
    badgeClass = 'bg-ice text-midnight border-transparent';
  } else if (product.customisable || product.type === 'custom') {
    badgeLabel = 'Customisable';
    badgeClass = 'bg-ice text-midnight border-transparent';
  }

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, { qty: 1 });
  };

  return (
    <article className="product-tile group relative aspect-square w-full min-w-0 bg-porcelain border border-sand rounded-sm overflow-hidden hover:shadow-panel hover:border-cobalt/40 transition-shadow flex flex-col">
      <Link to={`/product/${product.slug}`} className="relative block min-h-0 flex-1 overflow-hidden bg-ivory">
        <SmartImage
          src={product.image}
          thumbnail={product.images?.[0]?.thumbnail}
          alt={product.images?.[0]?.alt || product.name}
          fallbackLabel={product.category}
          className="w-full h-full object-contain transition-transform duration-300"
        />
      </Link>
      {product.originalPrice > product.price ? (
        <span className="offer-badge pointer-events-none absolute top-2 left-1.5 rounded-sm border border-gold bg-ivory px-1.5 py-1 text-[9px] sm:text-xs font-semibold text-midnight">
          {product.discountPercent || '<0.01'}% OFF
        </span>
      ) : <span className={`hidden sm:block pointer-events-none absolute top-2.5 left-2.5 max-w-[calc(100%-3.75rem)] truncate px-2.5 py-1 rounded-sm text-[9px] sm:text-[10px] font-semibold border ${badgeClass}`}>
          {badgeLabel}
        </span>}
      {!stagingPreview && <WishlistButton product={product} />}

      <div className="tile-caption">
        <div>
          <Link title={product.name} to={`/product/${product.slug}`}>
            <h3 className="font-sans font-medium text-[13px] sm:text-base text-midnight group-hover:text-logo-blue truncate leading-snug">
              {product.name}
            </h3>
          </Link>
          <p className="text-[11px] sm:text-xs text-charcoal mt-0.5 line-clamp-1">
            {maker ? 'By ' + maker.name : 'MRCAS Bazaar'}
          </p>
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="min-w-0">
            {(product.originalPrice ?? product.compareAtPrice) > product.price && <del className="block text-[10px] leading-tight text-espresso sm:text-xs">{formatINR(product.originalPrice ?? product.compareAtPrice)}</del>}
            <span className="font-sans font-semibold text-sm sm:text-base text-midnight whitespace-nowrap">{formatINR(product.price)}</span>
            {isService && <span className="hidden sm:inline text-[10px] text-charcoal ml-1">onwards</span>}
          </div>

          {isService ? (
            <Link
              to={`/services?service=${encodeURIComponent(product.subcategory || product.name)}`}
              className="px-3 py-2 rounded-sm bg-ivory text-midnight hover:bg-midnight hover:text-white text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {submissionsDisabled ? 'View' : 'Book'}
            </Link>
          ) : purchasesDisabled ? (
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center px-2.5 sm:px-3 min-h-10 rounded-md bg-ivory text-midnight border border-sand hover:border-gold text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
            >
              View
            </Link>
          ) : (
            <button
              type="button"
              disabled={isOutOfStock} onClick={handleQuickAdd} aria-label={`Add ${product.name} to cart`}
              className="inline-flex items-center gap-1 px-2 sm:px-3 min-h-10 rounded-md bg-cobalt hover:bg-deep-navy text-white text-[10px] sm:text-xs font-semibold transition-colors whitespace-nowrap shadow-sm"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
