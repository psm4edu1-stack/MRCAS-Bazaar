import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { WHATSAPP_NUMBER } from '../../config/constants';
import { buildWhatsAppUrl, formatINR } from '../../utils/formatters';
import SmartImage from '../../components/common/SmartImage';
import ProductCard from '../../components/shop/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { products, reviews, addToCart } = useStore();
  const { showToast } = useToast();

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
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-navy-950">Product not found</h1>
        <p className="text-sm text-slate-600">
          This item may have been removed or renamed in the admin catalogue.
        </p>
        <Link
          to="/shop"
          className="inline-block px-5 py-2.5 rounded-xl bg-navy-800 text-white text-sm font-semibold"
        >
          Back to shop
        </Link>
      </div>
    );
  }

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
    showToast(`Added ${qty} × "${product.name}" to your cart`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="text-xs text-slate-500 mb-6 flex flex-wrap items-center gap-1.5">
        <Link to="/" className="hover:text-navy-800">
          Home
        </Link>
        <span>/</span>
        <Link
          to={product.categorySlug === 'services' ? '/services' : `/shop/${product.categorySlug}`}
          className="hover:text-navy-800"
        >
          {product.category}
        </Link>
        <span>/</span>
        <span>{product.subcategory}</span>
        <span>/</span>
        <span className="text-navy-900 font-medium">{product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Image Column */}
        <div className="lg:col-span-6">
          <div className="aspect-square rounded-3xl overflow-hidden bg-slate-100 border border-slate-200 shadow-xs">
            <SmartImage
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
            />
          </div>
        </div>

        {/* Purchase Details Column */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-navy-950">{product.name}</h1>
            <div className="flex items-center gap-2 mt-2 text-sm text-slate-600">
              <div className="flex items-center text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
                <span className="ml-1 font-semibold text-slate-900">{product.rating}</span>
              </div>
              <span>&bull;</span>
              <span>{product.reviewCount} reviews</span>
            </div>
          </div>

          <div className="text-3xl font-extrabold text-navy-950">
            {formatINR(product.price)}
            {isService && <span className="text-sm font-normal text-slate-500 ml-2">per person / unit</span>}
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-navy-50 text-navy-800 border border-navy-100">
              Handmade at MRCAS
            </span>
            {product.customisable && (
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                Customisable
              </span>
            )}
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              {isOutOfStock
                ? `Made to order (${product.leadTimeDays} days)`
                : isService
                  ? 'Campus & Madurai Venue'
                  : `In stock (${product.stockQty} available)`}
            </span>
          </div>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            {product.shortDescription}
          </p>

          {/* Size Selector */}
          {product.sizes?.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">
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
                        ? 'bg-navy-800 text-white border-navy-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-navy-700'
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
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-2">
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
                        ? 'bg-navy-800 text-white border-navy-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-navy-700'
                    }`}
                  >
                    {colour}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Optional Personalisation */}
          {!isService && (
            <div>
              <label
                htmlFor="personalisation"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5"
              >
                Personalisation note (optional)
              </label>
              <input
                id="personalisation"
                type="text"
                value={personalisationNote}
                onChange={(e) => setPersonalisationNote(e.target.value)}
                placeholder="e.g. Match my maroon saree or add initials"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
              />
            </div>
          )}

          {/* Quantity + CTAs */}
          {isService ? (
            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={() =>
                  navigate(`/services?service=${encodeURIComponent(product.subcategory)}`)
                }
                className="w-full py-3.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Calendar className="h-4 w-4" /> Book this service slot
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 rounded-xl bg-whatsapp-600 hover:bg-whatsapp-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="h-4 w-4" /> Enquire on WhatsApp
              </a>
            </div>
          ) : (
            <div className="pt-2 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                {/* Quantity Stepper */}
                <div className="inline-flex items-center justify-between border border-slate-200 rounded-xl px-2 py-1.5 sm:w-36 bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-bold text-sm text-navy-950">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Add to Cart */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex-1 py-3.5 px-6 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <ShoppingBag className="h-4 w-4" /> Add to cart
                </button>
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3.5 rounded-xl bg-whatsapp-600 hover:bg-whatsapp-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="h-4 w-4" /> Order on WhatsApp
              </a>

              <Link
                to="/custom-order"
                className="inline-block text-sm font-semibold text-navy-800 hover:underline"
              >
                Want a different design? Request a custom piece
              </Link>
            </div>
          )}

          {/* Maker & Photographer Credits */}
          <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-navy-800 text-white flex items-center justify-center shrink-0">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="text-sm">
              <p className="font-semibold text-navy-950">
                Made by {product.makerName}, B.Sc. {product.makerDept}
              </p>
              <p className="text-xs text-slate-600">
                Photographed by {product.photographerName}, B.Sc. Visual Communication
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Info Tabs */}
      <div className="mt-12 border-t border-slate-200 pt-8">
        <div className="flex flex-wrap gap-6 border-b border-slate-200 pb-3">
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
                  ? 'border-navy-800 text-navy-950'
                  : 'border-transparent text-slate-500 hover:text-navy-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="py-6 text-sm sm:text-base text-slate-700 leading-relaxed max-w-3xl">
          {activeTab === 'details' && <p>{product.longDescription}</p>}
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
                <p className="text-slate-500">No verified reviews yet for this piece.</p>
              ) : (
                productReviews.map((rev) => (
                  <div key={rev.id} className="bg-white border border-slate-200 rounded-xl p-4">
                    <p className="font-semibold text-navy-950 text-sm">{rev.reviewerName}</p>
                    <p className="text-slate-600 text-sm mt-1">{rev.text}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-10 pt-8 border-t border-slate-200">
          <h2 className="text-xl font-bold text-navy-950 mb-5">You may also like</h2>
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
