import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  Expand,
  ChevronLeft,
  ChevronRight,
  X,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { WHATSAPP_NUMBER } from '../../config/constants';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';
import SmartImage from '../../components/common/SmartImage';
import ProductCard, { WishlistButton } from '../../components/shop/ProductCard';

function ProductGallery({ product }) {
  const viewer = useRef(null);
  const main = useRef(null);
  const enlarged = useRef(null);
  const [index, setIndex] = useState(0);
  const images = new Map();
  if (product.image) images.set(product.image, product.name);
  for (const photo of product.images || []) {
    if (photo.url) images.set(photo.url, photo.alt || product.name);
  }
  const photos = Array.from(images);
  const current = photos[index]?.[0];
  const move = (ref, i) => {
    const track = ref.current;
    const target = Math.max(0, Math.min(i, photos.length - 1));
    track.scrollLeft = target * track.clientWidth;
    setIndex(target);
  };
  function slides(ref, zoom) {
    return <>
      <div ref={ref} className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
        onScroll={({ currentTarget: track }) => {
          if (track.clientWidth && viewer.current?.open === zoom)
            setIndex(Math.round(track.scrollLeft / track.clientWidth));
        }}>
        {photos.map(([url, alt], i) => (
          <div key={url} className="relative size-full shrink-0 snap-center">
            <SmartImage src={url} alt={alt} className="size-full object-contain" />
            {!zoom && <button type="button" aria-label="Enlarge product image" tabIndex={i === index ? 0 : -1}
              className="absolute inset-0 cursor-zoom-in" onClick={() => {
                viewer.current.showModal();
                move(enlarged, i);
              }}>
              <Expand className="absolute bottom-4 right-4 size-9 rounded-full bg-white/90 p-2 text-midnight" />
            </button>}
          </div>
        ))}
      </div>
      {photos.length > 1 && <>
        {[-1, 1].map(step => (
          <button key={step} type="button" aria-label={step < 0 ? 'Previous photo' : 'Next photo'}
            disabled={!photos[index + step]} onClick={() => move(ref, index + step)}
            className={`absolute top-1/2 -translate-y-1/2 grid size-11 place-items-center rounded-full bg-white/90 text-midnight shadow disabled:opacity-40 ${step < 0 ? 'left-2' : 'right-2'}`}>
            {step < 0 ? <ChevronLeft /> : <ChevronRight />}
          </button>
        ))}
        <span aria-live="polite" className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-xs text-midnight">{index+1} / {photos.length}</span>
      </>}
    </>;
  }

  return (
    <div className="min-w-0 lg:sticky lg:top-28" onKeyDown={e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      move(viewer.current.open ? enlarged : main, index + (e.key === 'ArrowLeft' ? -1 : 1));
    }}>
      <div className="relative aspect-square overflow-hidden rounded-xl border border-sand bg-white">
        {photos.length ? slides(main, false) : <SmartImage className="size-full" alt={product.name} />}
        {import.meta.env.VITE_STAGING_PREVIEW !== 'true' && <WishlistButton product={product} />}
      </div>
      {images.size > 1 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {photos.map(([url, alt], i) => (
            <button type="button" key={url} aria-pressed={url === current} onClick={() => move(main, i)}
              className="size-16 rounded-lg border border-sand bg-white p-1 aria-pressed:border-midnight">
              <SmartImage src={url} alt={alt} className="size-full object-contain" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={viewer} aria-label={product.name} onClose={() => move(main, index)}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.currentTarget.close();
          }
        }}
        className="m-auto rounded-xl bg-white p-3 backdrop:bg-midnight/70">
        <div className="relative size-[min(86vw,80svh)]">{slides(enlarged, true)}</div>
        <button type="button" aria-label="Close product image" onClick={() => viewer.current.close()}
          className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-midnight text-white"><X size={20} /></button>
      </dialog>
    </div>
  );
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    products,
    dataMode,
    backendError,
    reviews,
    addToCart,
    makers,
    purchasesDisabled,
    submissionsDisabled,
  } = useStore();

  const product = products.find((p) => p.slug === slug);

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColour, setSelectedColour] = useState('');
  const [personalisationNote, setPersonalisationNote] = useState('');
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState('details');

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes?.[0] || '');
      setSelectedColour(product.colours?.[0] || '');
      setPersonalisationNote('');
      setQty(1);
    }
  }, [product?.id]);

  if (!product && dataMode === 'connecting') return <p role="status" className="p-8">Loading product...</p>;
  if (!product && backendError) return <p role="alert" className="p-8">Catalogue unavailable. Retrying...</p>;
  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-semibold text-midnight">Product not found</h1>
        <p className="text-sm text-charcoal">
          This item may have been removed or renamed in the admin catalogue.
        </p>
        <Link
          to="/shop"
          className="inline-block px-5 py-2.5 rounded-xl bg-midnight text-white text-sm font-semibold"
        >
          Back to shop
        </Link>
      </div>
    );
  }

  const maker = makers.find((m) => m.consentGiven === true && m.id === product.makerId);
  const photographer = makers.find((m) => m.consentGiven === true && m.name === product.photographerName);
  const productReviews = reviews.filter((r) => r.productId === product.id && r.approved);
  const related = products
    .filter((p) => p.id !== product.id && p.categorySlug === product.categorySlug)
    .slice(0, 4);

  const isService = product.type === 'service';
  const isOutOfStock = product.type === 'ready' && Number(product.stockQty) <= 0;

  const whatsappMessage = [
    `Hello MRCAS Bazaar! I would like to order:`,
    `Product: ${product.name}`,
    selectedSize ? `Option/Size: ${selectedSize}` : null,
    selectedColour ? `Colour: ${selectedColour}` : null,
    `Quantity: ${qty}`,
    personalisationNote ? `Note: ${personalisationNote}` : null,
    `Price: ${formatINR(product.price * qty)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappHref = buildWhatsAppUrl(WHATSAPP_NUMBER, whatsappMessage);

  const handleAddToCart = () => {
    addToCart(product, {
      qty,
      selectedSize,
      selectedColour,
      personalisationNote,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="text-xs text-charcoal mb-6 flex flex-wrap items-center gap-1.5">
        <Link to="/" className="hover:text-midnight">
          Home
        </Link>
        <span>/</span>
        <Link
          to={product.categorySlug === 'services' ? '/services' : `/shop/${product.categorySlug}`}
          className="hover:text-midnight"
        >
          {product.category}
        </Link>
        <span>/</span>
        <span>{product.subcategory}</span>
        <span>/</span>
        <span className="text-midnight font-medium">{product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Column */}
        <div className="lg:col-span-6">
          <ProductGallery key={product.id} product={product} />
        </div>

        {/* Purchase Details Column */}
        <div className="lg:col-span-6 space-y-6 lg:pl-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">{product.name}</h1>
            <div hidden={product.rating == null} className="flex items-center gap-2 mt-2 text-sm text-charcoal">
              <div className="flex items-center text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
                <span className="ml-1 font-semibold text-midnight">{product.rating}</span>
              </div>
              <span>&bull;</span>
              <span>{product.reviewCount} reviews</span>
            </div>
          </div>

          <div className="text-3xl font-semibold text-midnight">
            {(product.originalPrice ?? product.compareAtPrice) > product.price && <del className="mr-2 text-base">{formatINR(product.originalPrice ?? product.compareAtPrice)}</del>}
            {formatINR(product.price)}
            {isService && <span className="text-sm font-normal text-charcoal ml-2">per person / unit</span>}
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-porcelain text-midnight border border-sand">
              Handmade at MRCAS
            </span>
            {product.customisable && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-porcelain text-charcoal border border-sand">
                Customisable
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-ivory text-charcoal border border-sand">
              {isOutOfStock ? 'Out of stock' : product.type === 'custom'
                ? `Made to order${product.leadTimeDays == null ? '' : ' ('+product.leadTimeDays+' days)'}`
                : isService
                  ? 'Campus & Madurai Venue'
                  : `In stock (${product.stockQty} available)`}
            </span>
          </div>

          <p className="text-sm sm:text-base text-charcoal leading-relaxed">
            {product.shortDescription}
          </p>

          {/* Size Selector */}
          {product.sizes?.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-2">
                Size / Option
              </label>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      selectedSize === size
                        ? 'bg-midnight text-white border-midnight'
                        : 'bg-porcelain text-charcoal border-sand hover:border-gold'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Colour Selector */}
          {product.colours?.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-2">
                Colour / Variant
              </label>
              <div className="flex flex-wrap gap-2">
                {product.colours.map((colour) => (
                  <button
                    key={colour}
                    type="button"
                    onClick={() => setSelectedColour(colour)}
                    className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      selectedColour === colour
                        ? 'bg-midnight text-white border-midnight'
                        : 'bg-porcelain text-charcoal border-sand hover:border-gold'
                    }`}
                  >
                    {colour}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Optional Personalisation */}
          {!isService && !purchasesDisabled && (
            <div>
              <label
                htmlFor="personalisation"
                className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-1.5"
              >
                Personalisation note (optional)
              </label>
              <input
                id="personalisation"
                type="text"
                value={personalisationNote}
                onChange={(e) => setPersonalisationNote(e.target.value)}
                placeholder="e.g. Match my maroon saree or add initials"
                className="w-full px-3.5 py-2.5 text-sm border border-sand rounded-xl focus:outline-none focus:border-gold"
              />
            </div>
          )}

          {/* Quantity + CTAs */}
          {isService ? (
            <div className="pt-2 space-y-3">
              {submissionsDisabled ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-900">
                  Service booking is temporarily unavailable during this staging preview.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/services?service=${encodeURIComponent(product.subcategory)}`)
                  }
                  className="w-full py-3.5 rounded-xl bg-midnight hover:bg-deep-navy text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Calendar className="h-4 w-4" /> Book this service slot
                </button>
              )}
              {!purchasesDisabled && WHATSAPP_NUMBER && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3.5 rounded-xl bg-porcelain border border-sand hover:bg-sand text-midnight font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" /> Enquire on WhatsApp
                </a>
              )}
            </div>
          ) : (
            <div className="pt-2 space-y-3">
              {purchasesDisabled ? (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-900">
                  Purchasing, cart, checkout, and custom order requests are temporarily unavailable
                  during this private staging preview.
                </div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-3">
                    {/* Quantity Stepper */}
                    <div className="inline-flex items-center justify-between border border-sand rounded-xl px-2 py-1.5 sm:w-36 bg-porcelain">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="p-1.5 rounded-lg hover:bg-ivory text-charcoal"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-semibold text-sm text-midnight">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(20, q + 1))}
                        className="p-1.5 rounded-lg hover:bg-ivory text-charcoal"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Add to Cart */}
                    <button
                      type="button"
                      disabled={isOutOfStock} onClick={handleAddToCart}
                      className="flex-1 py-3.5 px-6 rounded-xl bg-midnight hover:bg-deep-navy text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                    >
                      <ShoppingBag className="h-4 w-4" /> Add to cart
                    </button>
                  </div>

                  {WHATSAPP_NUMBER && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-3.5 rounded-xl bg-porcelain border border-sand hover:bg-sand text-midnight font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" /> Order on WhatsApp
                    </a>
                  )}
                </>
              )}

              {!submissionsDisabled && (
                <Link
                  to="/custom-order"
                  className="inline-block text-sm font-semibold text-midnight hover:underline"
                >
                  Want a different design? Request a custom piece
                </Link>
              )}
            </div>
          )}

          {/* Maker & Photographer Credits */}
          <div className="border border-sand rounded-2xl p-4 bg-porcelain flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-midnight text-white flex items-center justify-center shrink-0">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="font-semibold text-midnight">
                {maker ? <Link className="underline decoration-gold underline-offset-4" to={`/shop?maker=${encodeURIComponent(maker.id)}`}>Made by {maker.name}</Link> : 'MRCAS Bazaar'}
              </p>
              {photographer && <p className="text-xs text-charcoal">Photographed by {photographer.name}</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Info Tabs */}
      <div className="mt-12 border-t border-sand pt-8">
        <div className="flex flex-wrap gap-6 border-b border-sand pb-3">
          {[
            { id: 'details', label: 'Details' },
            { id: 'care', label: 'Care' },
            { id: 'shipping', label: 'Shipping & returns' },
            { id: 'reviews', label: `Reviews (${productReviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`text-sm font-semibold pb-3 -mb-3.5 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-midnight text-midnight'
                  : 'border-transparent text-charcoal hover:text-midnight'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="py-6 text-sm sm:text-base text-charcoal leading-relaxed max-w-3xl">
          {activeTab === 'details' && <div className="space-y-2 whitespace-pre-line">
            <p>{product.longDescription}</p>
            {Object.entries({Material:product.material,Dimensions:product.dimensions,Weight:product.weight,Delivery:product.deliveryInfo})
              .map(([label,value])=>value && <p key={label}>{label}: {value}</p>)}
          </div>}
          {activeTab === 'care' && <p>{product.careInstructions}</p>}
          {activeTab === 'shipping' && (
            <p>
              Free campus pick-up is available at the MRCAS CDFT Department Studio during working
              hours (9:30 AM – 4:00 PM). Local delivery across Madurai is charged at a flat ₹60
              courier fee. Because items are handcrafted, custom orders are non-returnable unless
              damaged on arrival.
            </p>
          )}
          {activeTab === 'reviews' && (
            <div className="space-y-4">
              {productReviews.length === 0 ? (
                <p className="text-charcoal">No verified reviews yet for this piece.</p>
              ) : (
                productReviews.map((rev) => (
                  <div key={rev.id} className="bg-porcelain border border-sand rounded-xl p-4">
                    <p className="font-semibold text-midnight text-sm">{rev.reviewerName}</p>
                    <p className="text-charcoal text-sm mt-1">{rev.text}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-10 pt-8 border-t border-sand">
          <h2 className="text-xl font-semibold text-midnight mb-5">You may also like</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
