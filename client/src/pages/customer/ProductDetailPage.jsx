import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import SmartImage from '../../components/common/SmartImage';

function normalizePhotos(product) {
  const seen = new Set();
  const list = [];
  const push = (item) => {
    const url = typeof item === 'string' ? item : item?.url;
    if (!url || seen.has(url)) return;
    seen.add(url);
    list.push({
      url,
      thumbnail: item?.thumbnail || url,
      thumb: item?.thumb || item?.thumbnail || url,
      width: item?.width,
      height: item?.height,
      alt: item?.alt || product.name,
    });
  };
  for (const photo of product.images || []) push(photo);
  if (product.image) push({ url: product.image, alt: product.name });
  return list;
}

function ProductGallery({ product }) {
  const photos = useMemo(() => normalizePhotos(product), [product]);
  const [index, setIndex] = useState(0);
  const viewer = useRef(null);
  const touchStart = useRef(null);

  useEffect(() => {
    setIndex(0);
  }, [product.id]);

  const current = photos[index] || null;
  const go = (next) => {
    if (!photos.length) return;
    setIndex((next + photos.length) % photos.length);
  };

  function handleTouchEnd(e) {
    if (!touchStart.current || photos.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.clientX;
    const dy = e.changedTouches[0].clientY - touchStart.current.clientY;
    touchStart.current = null;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      go(index + (dx < 0 ? 1 : -1));
    }
  }

  return (
    <div
      className="pdp-gallery"
      tabIndex={0}
      aria-label="Product image gallery"
      onKeyDown={(e) => {
        if (photos.length < 2) return;
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      }}
    >
      <div
        className="pdp-main-frame"
        onTouchStart={(e) => { touchStart.current = e.touches[0]; }}
        onTouchEnd={handleTouchEnd}
      >
        {current ? (
          <SmartImage
            key={current.url}
            src={current.url}
            thumbnail={current.thumbnail}
            srcSet={current.thumbnail !== current.url ? `${current.thumbnail} 600w, ${current.url} 1200w` : undefined}
            sizes="(max-width: 1023px) 94vw, 48vw"
            alt={`${current.alt} — photo ${index + 1}`}
            width={current.width}
            height={current.height}
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding={index === 0 ? 'sync' : 'async'}
            fetchPriority={index === 0 ? 'high' : 'auto'}
            className="pdp-main-img"
          />
        ) : (
          <SmartImage alt={product.name} className="pdp-main-img" />
        )}

        {current && (
          <button
            type="button"
            className="pdp-zoom-btn"
            aria-label="Enlarge product image"
            onClick={() => viewer.current?.showModal()}
          >
            <Expand size={18} />
          </button>
        )}

        {photos.length > 1 && (
          <>
            <button
              type="button"
              className="pdp-nav-btn prev"
              aria-label="Previous photo"
              onClick={() => go(index - 1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="pdp-nav-btn next"
              aria-label="Next photo"
              onClick={() => go(index + 1)}
            >
              <ChevronRight size={20} />
            </button>
            <span className="pdp-counter" aria-live="polite">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>

      {photos.length > 1 && (
        <div className="pdp-thumbs" role="group" aria-label="Product photo thumbnails">
          {photos.map((photo, i) => (
            <button
              key={photo.url}
              type="button"
              className="pdp-thumb"
              aria-label={`Show photo ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              <SmartImage
                src={photo.thumb}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-contain"
              />
            </button>
          ))}
        </div>
      )}

      <dialog
        ref={viewer}
        className="pdp-lightbox"
        aria-label={product.name}
        onClick={(e) => { if (e.target === e.currentTarget) viewer.current?.close(); }}
      >
        {current && (
          <div className="pdp-lightbox-body">
            <button
              type="button"
              className="pdp-lightbox-close"
              aria-label="Close enlarged photo"
              onClick={() => viewer.current?.close()}
            >
              <X size={20} />
            </button>
            <img src={current.url} alt={current.alt} className="pdp-lightbox-img" />
            {photos.length > 1 && (
              <div className="pdp-lightbox-controls">
                <button type="button" aria-label="Previous photo" onClick={() => go(index - 1)}>
                  <ChevronLeft size={20} />
                </button>
                <span>{index + 1} / {photos.length}</span>
                <button type="button" aria-label="Next photo" onClick={() => go(index + 1)}>
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}

function SimilarCard({ product }) {
  const { isWishlisted, toggleWishlist } = useStore();
  const saved = isWishlisted(product.id);
  const photo = product.images?.[0];
  const imgSrc = photo?.thumbnail || photo?.url || product.image;
  const isOut = product.type === 'ready' && Number(product.stockQty) <= 0;
  const status = product.type === 'custom'
    ? 'Made to order'
    : isOut ? 'Out of stock' : 'In stock';

  return (
    <article className="product pdp-similar-card">
      <div className="photo-wrap">
        <Link to={'/product/' + product.slug} className="pdp-similar-media" aria-label={`View ${product.name}`}>
          <SmartImage
            src={imgSrc}
            alt={photo?.alt || product.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain"
          />
        </Link>
        {!product.readOnly && (
          <button
            type="button"
            className="save"
            aria-label={'Wishlist ' + product.name}
            aria-pressed={saved}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
          >
            {saved ? '♥' : '♡'}
          </button>
        )}
      </div>
      <div className="product-info">
        <h3 title={product.name}>
          <Link to={'/product/' + product.slug} className="product-title-link">
            {product.name}
          </Link>
        </h3>
        <div className="pdp-similar-meta">
          <span className="price">{formatINR(product.price)}</span>
          <span className={`pdp-similar-stock${isOut ? ' is-out' : ''}`}>{status}</span>
        </div>
      </div>
    </article>
  );
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    products,
    dataMode,
    backendError,
    addToCart,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const product = products.find((p) => p.slug === slug);

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColour, setSelectedColour] = useState('');
  const [personalisationNote, setPersonalisationNote] = useState('');
  const [qty, setQty] = useState(1);
  const [selectionError, setSelectionError] = useState('');

  function handleBackToShop() {
    let target = '/shop';
    let returnY = null;
    try {
      const raw = sessionStorage.getItem('mrcas:last-shop');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.path && String(parsed.path).startsWith('/shop')) {
          target = parsed.path;
          if (typeof parsed.returnY === 'number') returnY = parsed.returnY;
        }
      }
    } catch {}
    if (location.state?.fromShop && String(location.state.fromShop).startsWith('/shop')) {
      target = location.state.fromShop;
      if (typeof location.state.returnY === 'number') returnY = location.state.returnY;
    }
    navigate(target, returnY != null ? { state: { returnY } } : undefined);
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (product) {
      setSelectedSize(product.sizes?.[0] || '');
      setSelectedColour(product.colours?.[0] || '');
      setPersonalisationNote('');
      setQty(1);
      setSelectionError('');
    }
  }, [product?.id]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    const active = products.filter(
      (p) => p.id !== product.id && p.status === 'active' && p.categorySlug !== 'services' && p.type !== 'service'
    );
    const sameCat = active.filter((p) => p.categorySlug === product.categorySlug);
    const others = active.filter((p) => p.categorySlug !== product.categorySlug);
    const seen = new Set();
    const out = [];
    for (const item of [...sameCat, ...others]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
      if (out.length === 4) break;
    }
    return out;
  }, [products, product]);

  if (!product && dataMode === 'connecting') {
    return <p role="status" className="wrap py-16">Loading product…</p>;
  }
  if (!product && backendError) {
    return <p role="alert" className="wrap py-16">Catalogue unavailable. Retrying…</p>;
  }
  if (!product) {
    return (
      <div className="wrap py-20 text-center space-y-4">
        <h1>Product not found</h1>
        <p className="muted">This item may have been removed or renamed in the catalogue.</p>
        <Link to="/shop" className="button primary">Back to shop</Link>
      </div>
    );
  }

  const isService = product.type === 'service';
  const maxQty = product.type === 'ready' ? Math.max(0, Math.min(20, Number(product.stockQty) || 0)) : 20;
  const isOutOfStock = product.type === 'ready' && Number(product.stockQty) <= 0;
  const saved = isWishlisted(product.id);

  const availabilityLabel = product.readOnly
    ? 'Preview only'
    : isOutOfStock
      ? 'Out of stock'
      : product.type === 'custom'
        ? `Made to order${product.leadTimeDays == null ? '' : ` (${product.leadTimeDays} days)`}`
        : isService
          ? 'Campus appointment'
          : `In stock (${product.stockQty} available)`;

  const specifications = [
    ['Category', product.category],
    ['Subcategory', product.subcategory],
    ['Material', product.material],
    ['Dimensions', product.dimensions],
    ['Weight', product.weight],
    ['Delivery', product.deliveryInfo],
    ['Lead time', product.leadTimeDays == null ? null : `${product.leadTimeDays} days`],
    ['Available quantity', product.type === 'ready' && product.stockQty != null ? String(product.stockQty) : null],
  ].filter(([, val]) => val != null && String(val).trim() !== '');

  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    product.category ? { label: product.category, to: product.categorySlug === 'services' ? '/services' : `/shop/${product.categorySlug}` } : null,
    product.subcategory ? { label: product.subcategory, to: null } : null,
    { label: product.name, to: null },
  ].filter(Boolean);

  function handleAddToCart() {
    if (product.sizes?.length > 0 && !selectedSize) {
      setSelectionError('Please select a size / option before adding to cart.');
      return;
    }
    if (product.colours?.length > 0 && !selectedColour) {
      setSelectionError('Please select a colour / variant before adding to cart.');
      return;
    }
    setSelectionError('');
    addToCart(product, {
      qty,
      selectedSize: selectedSize || undefined,
      selectedColour: selectedColour || undefined,
      personalisationNote: personalisationNote.trim() || undefined,
    });
  }

  return (
    <div className="pdp-page wrap">
      <div className="pdp-back-wrap">
        <button type="button" className="button secondary pdp-back-btn" onClick={handleBackToShop}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Shop</span>
        </button>
      </div>

      <nav className="pdp-breadcrumb" aria-label="Breadcrumb">
        {breadcrumbs.map((crumb, i) => (
          <span key={crumb.label + i} className="pdp-crumb">
            {i > 0 && <span aria-hidden="true">/</span>}
            {crumb.to && i < breadcrumbs.length - 1 ? (
              <Link to={crumb.to}>{crumb.label}</Link>
            ) : (
              <span aria-current={i === breadcrumbs.length - 1 ? 'page' : undefined}>{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>

      <section className="pdp-main" aria-labelledby="pdp-title">
        <div className="pdp-gallery-col">
          <p className="eyebrow">SELECTED PRODUCT</p>
          <ProductGallery key={product.id} product={product} />
        </div>

        <div className="pdp-info-col">
          <p className="eyebrow">PRODUCT INFORMATION</p>
          <h1 id="pdp-title" className="pdp-title">{product.name}</h1>
          {product.category && (
            <Link className="pdp-category" to={`/shop/${product.categorySlug}`}>
              {product.category}
            </Link>
          )}

          <div className="pdp-price-row">
            <span className="pdp-price">{formatINR(product.price)}</span>
            {(product.originalPrice ?? product.compareAtPrice) > product.price && (
              <del className="pdp-original-price">
                {formatINR(product.originalPrice ?? product.compareAtPrice)}
              </del>
            )}
            <span className={`pdp-stock-pill${isOutOfStock ? ' is-out' : ''}`}>
              {availabilityLabel}
            </span>
          </div>

          {(product.longDescription || product.shortDescription) && (
            <div className="pdp-section">
              <h2>Description</h2>
              <p className="pdp-description">
                {product.longDescription || product.shortDescription}
              </p>
            </div>
          )}

          {specifications.length > 0 && (
            <div className="pdp-section">
              <h2>Specifications</h2>
              <dl className="pdp-specs">
                {specifications.map(([label, value]) => (
                  <div key={label} className="pdp-spec-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {product.careInstructions && (
            <div className="pdp-section">
              <h2>Care Instructions</h2>
              <p className="pdp-description">{product.careInstructions}</p>
            </div>
          )}

          {product.sizes?.length > 0 && (
            <div className="pdp-section">
              <span className="pdp-label">Size / Option</span>
              <div className="pdp-options" role="group" aria-label="Size or option">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={selectedSize === size}
                    className={`pdp-option${selectedSize === size ? ' is-selected' : ''}`}
                    onClick={() => { setSelectedSize(size); setSelectionError(''); }}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.colours?.length > 0 && (
            <div className="pdp-section">
              <span className="pdp-label">Colour / Variant</span>
              <div className="pdp-options" role="group" aria-label="Colour or variant">
                {product.colours.map((colour) => (
                  <button
                    key={colour}
                    type="button"
                    aria-pressed={selectedColour === colour}
                    className={`pdp-option${selectedColour === colour ? ' is-selected' : ''}`}
                    onClick={() => { setSelectedColour(colour); setSelectionError(''); }}
                  >
                    {colour}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!product.readOnly && !isService && product.customisable && (
            <div className="pdp-section">
              <label htmlFor="pdp-note" className="pdp-label">
                Personalisation note (optional)
              </label>
              <input
                id="pdp-note"
                type="text"
                maxLength={240}
                value={personalisationNote}
                onChange={(e) => setPersonalisationNote(e.target.value)}
                placeholder="e.g. Colour preference or initials"
                className="pdp-input"
              />
            </div>
          )}

          {!product.readOnly && !isService && (
            <div className="pdp-section">
              <span className="pdp-label">Quantity</span>
              <div className="pdp-qty" role="group" aria-label="Quantity selector">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1 || isOutOfStock}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  <Minus size={16} />
                </button>
                <span aria-live="polite">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={qty >= maxQty || isOutOfStock}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          )}

          {selectionError && (
            <p role="alert" className="pdp-error">{selectionError}</p>
          )}

          <div className="pdp-actions">
            {isService ? (
              <button
                type="button"
                className="button primary pdp-btn-full"
                onClick={() => navigate(`/services?service=${encodeURIComponent(product.subcategory || product.name)}`)}
              >
                <Calendar size={17} /> Book this service
              </button>
            ) : (
              !product.readOnly && (
                <div className="pdp-action-row">
                  <button
                    type="button"
                    aria-pressed={saved}
                    className={`button secondary pdp-wishlist-btn${saved ? ' is-saved' : ''}`}
                    onClick={() => toggleWishlist(product.id)}
                  >
                    <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
                    {saved ? 'Wishlisted' : 'Add to Wishlist'}
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    className="button primary pdp-cart-btn"
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag size={17} />
                    {isOutOfStock ? 'Out of Stock' : 'Add to Cart'}
                  </button>
                </div>
              )
            )}
            <Link to="/shop" className="button secondary pdp-continue-btn">
              <ArrowLeft size={16} /> Continue Shopping
            </Link>
          </div>
        </div>
      </section>

      {similarProducts.length > 0 && (
        <section className="pdp-similar" aria-labelledby="similar-heading">
          <div className="pdp-similar-head">
            <p className="eyebrow">MORE FROM THE MARKETPLACE</p>
            <h2 id="similar-heading">Similar Products</h2>
          </div>
          <div className="pdp-similar-grid">
            {similarProducts.map((item) => (
              <SimilarCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
