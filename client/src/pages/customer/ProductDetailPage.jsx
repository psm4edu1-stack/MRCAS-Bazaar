import Reviews from './Reviews';
import {Guide,Price} from './Guide';
import {listed} from '../../../../shopping.mjs';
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

import Creation from './Creation';
import {availability, productPhotos, optionLimit, stockLimit} from '../../utils/catalogue';



function ZoomPhoto({photo,step}) {
  const [scale,setScale]=useState(1);
  const gesture=useRef(null);
  const distance=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  function begin(e){
    const [a,b]=e.touches;
    gesture.current={x:a.clientX,y:a.clientY,left:e.currentTarget.scrollLeft,top:e.currentTarget.scrollTop,
      scale,d:b?Math.max(1,distance(e.touches)):0};
  }
  function move(e){
    const g=gesture.current;
    if(!g)return;
    if(g.d && e.touches.length===2){
      setScale(Math.max(1,Math.min(4,g.scale*distance(e.touches)/g.d)));
    }else if(!g.d && scale>1){
      e.currentTarget.scrollTo(g.left+g.x-e.touches[0].clientX,g.top+g.y-e.touches[0].clientY);
    }
  }
  function end(e){
    const g=gesture.current;
    gesture.current=null;
    if(g&&!g.d&&scale===1){
      const dx=e.changedTouches[0].clientX-g.x;
      if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-g.y))step(Math.sign(-dx));
    }
  }
  return <div className="photo-pan" tabIndex={0} aria-label="Photo. Press Enter to toggle zoom."
    onKeyDown={e=>{if(e.key==='Enter')setScale(scale===1?2:1)}}
    onTouchStart={begin} onTouchMove={move} onTouchEnd={end} onTouchCancel={()=>gesture.current=null}>
    <img src={photo.url} alt={photo.alt} className="pdp-lightbox-img" data-large={scale>1}
      onClick={()=>setScale(scale===1?2:1)} style={{width:scale*100+'%',height:scale*100+'%'}}/>
  </div>;
}

function ProductGallery({ product }) {
  const photos = useMemo(() => productPhotos(product), [product]);
  const [index, setIndex] = useState(0);
  const [open,setOpen]=useState(false);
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
      className="pdp-gallery" role="group"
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
        onClick={e=>{if(current && e.target.closest('img'))e.currentTarget.querySelector('.pdp-zoom-btn')?.click()}}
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
            onClick={e=>{e.currentTarget.focus();setOpen(true);viewer.current?.showModal()}}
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
        ref={viewer} onClose={()=>setOpen(false)}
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
            {open && <ZoomPhoto key={current.url} photo={current} step={delta=>go(index+delta)}/>}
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

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    products, cart, makers,
    dataMode,
    backendError,
    addToCart,
    isWishlisted,
    toggleWishlist,
  } = useStore();

  const product = products.find((p) => p.slug === slug && listed(p));

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColour, setSelectedColour] = useState('');
  const [qty, setQty] = useState(1);
  const [selectionError, setSelectionError] = useState('');

  function handleBackToShop() {
    const {fromShop, returnY, filtersOpen} = location.state || {};
    const target = /^\/shop(?:\/|\?|$)/.test(fromShop) ? fromShop : '/shop';
    navigate(target, {state:{returnY, filtersOpen}});
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (product) {
      setSelectedSize(product.sizes?.[0] || '');
      setSelectedColour(product.colours?.[0] || '');
      setQty(1);
      setSelectionError('');
    }
  }, [product?.id]);

  const remaining = product ? optionLimit(product, cart, selectedColour, selectedSize) : 0;
  useEffect(()=>setQty(q=>Math.max(1, Math.min(q, remaining))),[remaining]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    const active = products.filter(
      (p) => p.id !== product.id && p.slug !== product.slug && stockLimit(p)>0 && p.categorySlug !== 'services' && p.type !== 'service'
    );
    const sameCat = active.filter((p) => p.categorySlug === product.categorySlug);
    const others = active.filter((p) => p.categorySlug !== product.categorySlug);
    const seen = new Set();
    const out = [];
    for (const item of [...sameCat, ...others]) {
      if (seen.has(item.id) || seen.has(item.slug)) continue;
      seen.add(item.id); seen.add(item.slug);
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
  const maxQty = remaining;
  const isOutOfStock = !stockLimit(product);
  const saved = isWishlisted(product.id);
  const maker = makers.find(m=>m.id===product.makerId && m.consentGiven===true && m.approved===true);
  const availabilityLabel = isService ? 'Campus appointment' : availability(product);

  const specifications = [
    ['Category', product.category],
    ['Subcategory', product.subcategory],
    ['Maker', maker?.name],
    ['Material', product.material],
    ['Sizes', product.sizes?.join(', ')],
    ['Returns', product.returnConditions],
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
    if (!Number.isInteger(qty) || qty > maxQty || qty < 1) return;
    addToCart(product, {
      qty,
      selectedSize: selectedSize || undefined,
      selectedColour: selectedColour || undefined,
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
            <span className="pdp-price"><Price item={product}/></span>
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
              <h2>Product information</h2>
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
                    disabled={qty>maxQty}
                    className="button primary pdp-cart-btn"
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag size={17} />
                    {isOutOfStock ? availabilityLabel : maxQty===0 ? 'Cart at limit' : 'Add to Cart'}
                  </button>
                </div>
              )
            )}
            {!isService && <><Guide disabled={isOutOfStock||qty>maxQty} items={[{...product,qty,selectedSize,selectedColour}]}/><p>Delivery only &middot; Cash on Delivery</p><Guide/></>}
            <button type="button" onClick={handleBackToShop} className="button secondary pdp-continue-btn">
              <ArrowLeft size={16} /> Continue Shopping
            </button>
          </div>
        </div>
      </section>

      <Reviews key={product.id} product={product.id}/>
      {similarProducts.length > 0 && (
        <section className="pdp-similar" aria-labelledby="similar-heading">
          <div className="pdp-similar-head">
            <p className="eyebrow">MORE FROM THE MARKETPLACE</p>
            <h2 id="similar-heading">Similar Products</h2>
          </div>
          <div className="pdp-similar-grid">
            {similarProducts.map((item) => (
              <Creation similar key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
