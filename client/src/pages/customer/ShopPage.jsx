import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, Sparkles, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import SmartImage from '../../components/common/SmartImage';
import ProductCard from '../../components/shop/ProductCard';
import CustomOrderPage from './CustomOrderPage';

const PRODUCT_CATEGORY_CARDS = [
  {
    name: 'Home Décor',
    slug: 'home-decor',
    image: '/images/jute-runner.svg',
    caption: 'Wall art, jute & crochet',
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    image: '/images/kundan-bangles.svg',
    caption: 'Bangles, clips & bows',
  },
  {
    name: 'Others',
    slug: 'others',
    image: '/images/handpainted-saree.svg',
    caption: 'Sarees, embroidery & gifts',
  },
];

export default function ShopPage() {
  const { categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { products, makers } = useStore();

  const [customModalOpen, setCustomModalOpen] = useState(false);

  const searchQuery = searchParams.get('q') || '';
  const selectedMaker = searchParams.get('maker') || '';
  const sortBy = searchParams.get('sort') || 'newest';

  const activeCategory = PRODUCT_CATEGORY_CARDS.find((c) => c.slug === categorySlug) || null;
  const makerInfo = selectedMaker ? makers.find((m) => m.id === selectedMaker) : null;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (p.status !== 'active') return false;
      // By default on /shop, display physical product categories (Home Décor, Accessories, Others)
      if (!q && !activeCategory && p.categorySlug === 'services') return false;
      if (activeCategory && p.categorySlug !== activeCategory.slug) return false;
      if (selectedMaker && p.makerId !== selectedMaker) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.subcategory} ${p.makerName} ${p.shortDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    return list;
  }, [products, activeCategory, selectedMaker, searchQuery, sortBy]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next);
  };

  const selectCategory = (slug) => {
    const queryStr = searchParams.toString();
    const suffix = queryStr ? `?${queryStr}` : '';
    navigate(slug ? `/shop/${slug}${suffix}` : `/shop${suffix}`);
  };

  const clearAllFilters = () => {
    navigate('/shop');
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-950">Products</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          {makerInfo
            ? `Showing creations by ${makerInfo.name} (${makerInfo.department})`
            : 'Explore handmade crafts by MRCAS students or request a bespoke custom product.'}
        </p>
      </div>

      {/* A. CATEGORY CARDS (Home Décor, Accessories, Others) */}
      <section aria-labelledby="shop-categories-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="shop-categories-heading" className="text-sm font-bold uppercase tracking-wider text-slate-600">
            Browse by Category
          </h2>
          {activeCategory && (
            <button
              type="button"
              onClick={() => selectCategory('')}
              className="text-xs font-semibold text-navy-800 hover:underline"
            >
              Show All Products
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {PRODUCT_CATEGORY_CARDS.map((cat) => {
            const isActive = activeCategory?.slug === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => selectCategory(isActive ? '' : cat.slug)}
                className={`group text-left bg-white rounded-2xl overflow-hidden border transition-all flex items-center gap-3 p-2.5 sm:p-3 ${
                  isActive
                    ? 'border-navy-800 ring-2 ring-navy-800/20 bg-navy-50/40 shadow-sm'
                    : 'border-slate-200 hover:border-navy-700/40 hover:shadow-xs'
                }`}
              >
                <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                  <SmartImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-navy-950 truncate">
                    {cat.name}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 line-clamp-1">{cat.caption}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* B. CUSTOM PRODUCT (Separate clearly visible option below category cards) */}
      <section aria-label="Custom Product Option">
        <div className="rounded-2xl bg-gradient-to-r from-navy-900 to-navy-800 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-3.5 w-3.5" /> Made to Order
            </div>
            <h2 className="text-lg sm:text-xl font-bold">Custom Product</h2>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
              Want a specific saree colour, custom embroidery, or personalised name board? Submit
              your design idea directly to our CDFT student makers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="shrink-0 px-5 py-3 rounded-xl bg-white text-navy-950 hover:bg-navy-50 font-bold text-sm shadow-xs transition-colors"
          >
            Custom Product
          </button>
        </div>
      </section>

      {/* C & D. ALL PRODUCTS + CATEGORY FILTERING */}
      <section aria-labelledby="all-products-heading" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="all-products-heading" className="font-bold text-base text-navy-950 mr-2">
              {activeCategory ? `${activeCategory.name} (${filteredProducts.length})` : `All Products (${filteredProducts.length})`}
            </h2>

            <button
              type="button"
              onClick={() => selectCategory('')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                !activeCategory
                  ? 'bg-navy-800 text-white border-navy-800'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-navy-700'
              }`}
            >
              All Products
            </button>
            {PRODUCT_CATEGORY_CARDS.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => selectCategory(cat.slug)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  activeCategory?.slug === cat.slug
                    ? 'bg-navy-800 text-white border-navy-800'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-navy-700'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-52">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Filter by keyword..."
                className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-navy-700"
              />
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="text-sm border border-slate-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none focus:border-navy-700"
            >
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <p className="text-base font-semibold text-navy-950">No products matched your filter</p>
            <div className="flex justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 rounded-xl bg-navy-800 text-white text-sm font-semibold"
              >
                Show All Products
              </button>
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-navy-900 text-sm font-semibold"
              >
                Request Custom Product
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Custom Product Modal (Reuses CustomOrderPage.jsx) */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-navy-950">
                  Custom Product Request
                </h2>
                <p className="text-xs text-slate-500">
                  Submitted directly to the MRCAS CDFT Custom Requests queue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close custom product form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <CustomOrderPage embedded />
          </div>
        </div>
      )}
    </div>
  );
}
