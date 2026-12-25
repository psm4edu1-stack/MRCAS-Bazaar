import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import ProductCard from '../../components/shop/ProductCard';
import CustomOrderPage from './CustomOrderPage';
import { CategoryNav, OFFERS_CATEGORY, PRODUCT_CATEGORIES } from '../../components/shop/ShopDiscovery';

const PRICE_LIMIT = 2500;

export default function ShopPage() {
  const { categorySlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { products, categories, dataMode, backendError, makers: allMakers } = useStore();
  const makers = useMemo(() => allMakers.filter((maker) => maker.consentGiven === true), [allMakers]);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const searchQuery = searchParams.get('q') || '';
  const selectedMaker = searchParams.get('maker') || '';
  const sortBy = searchParams.get('sort') || 'newest';
  const maxPrice = Number(searchParams.get('maxPrice') || PRICE_LIMIT);
  const readyOnly = searchParams.get('availability') === 'ready';
  const navigation = useMemo(() => categories
    .filter(c => !c.parentId && !['custom-order','services','offers'].includes(c.slug))
    .map(c => ({ ...c, Icon:PRODUCT_CATEGORIES.find(item => item.slug === c.slug)?.Icon }))
    .sort((a,b) => (a.sortOrder ?? 0)-(b.sortOrder ?? 0)), [categories]);
  const activeCategory = categorySlug === 'offers' ? OFFERS_CATEGORY :
    navigation.find((category) => category.slug === categorySlug) || null;
  const makerInfo = selectedMaker ? makers.find((maker) => maker.id === selectedMaker) : null;

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (product.status !== 'active' || product.categorySlug === 'services') return false;
      if (activeCategory === OFFERS_CATEGORY) {
        if (!(product.originalPrice > product.price)) return false;
      } else if (activeCategory && product.categorySlug !== activeCategory.slug) return false;
      if (selectedMaker && product.makerId !== selectedMaker) return false;
      if (maxPrice < PRICE_LIMIT && Number(product.price) > maxPrice) return false;
      if (readyOnly && (product.type !== 'ready' || Number(product.stockQty) <= 0)) return false;
      if (query) {
        const searchable = `${product.name} ${product.category} ${product.subcategory} ${makers.find((maker) => maker.id === product.makerId)?.name || ''} ${product.shortDescription}`.toLowerCase();
        if (!searchable.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === 'price-desc') return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list.sort((a,b) => Number(!!b.featured)-Number(!!a.featured) ||
      (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
  }, [products, makers, activeCategory, selectedMaker, searchQuery, sortBy, maxPrice, readyOnly]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value && !(key === 'maxPrice' && Number(value) >= PRICE_LIMIT)) next.set(key, value);
    else next.delete(key);
    navigate({
      pathname: categorySlug ? `/shop/${categorySlug}` : '/shop',
      search: next.toString(),
    }, { state: { filterEdit: true } });
  };

  const selectCategory = (slug) => {
    const queryString = searchParams.toString();
    navigate(`${slug ? `/shop/${slug}` : '/shop'}${queryString ? `?${queryString}` : ''}`);
  };
  const clearAllFilters = () => navigate('/shop');

  const applied = [
    ['q', searchQuery],
    ['maker', makerInfo?.name],
    ['maxPrice', maxPrice < PRICE_LIMIT && 'Up to ?' + maxPrice.toLocaleString('en-IN')],
    ['availability', readyOnly && 'Ready to ship'],
  ].filter(([, label]) => label);

  const filterContent = (
    <div className="space-y-7">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-midnight">Price range</h3>
          <span className="text-xs text-charcoal">Up to ₹{maxPrice.toLocaleString('en-IN')}</span>
        </div>
        <input aria-label="Maximum price" type="range" min="0" max={PRICE_LIMIT} step="50" value={maxPrice}
          onChange={(event) => updateParam('maxPrice', event.target.value)}
          className="w-full accent-gold" />
        <div className="flex justify-between text-[11px] text-charcoal"><span>₹0</span><span>₹{PRICE_LIMIT.toLocaleString('en-IN')}+</span></div>
      </div>

      <div>
        <label htmlFor="maker-filter" className="mb-2 block text-sm font-semibold text-midnight">Seller</label>
        <select id="maker-filter" value={selectedMaker} onChange={(event) => updateParam('maker', event.target.value)}
          className="w-full rounded-xl border border-gold bg-white px-3 py-2.5 text-sm text-charcoal focus:ring-1 focus:ring-gold">
          <option value="">All sellers</option>
          {makers.filter((maker) => products.some((product) => product.makerId === maker.id && product.categorySlug !== 'services')).map((maker) => (
            <option key={maker.id} value={maker.id}>{maker.name}</option>
          ))}
        </select>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-midnight">Availability</h3>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-charcoal">
          <input type="checkbox" checked={readyOnly} onChange={(event) => updateParam('availability', event.target.checked ? 'ready' : '')} className="h-4 w-4 accent-gold" />
          Ready to ship
        </label>
      </div>

      <div>
        <label htmlFor="sort-filter" className="mb-2 block text-sm font-semibold text-midnight">Sort by</label>
        <select id="sort-filter" value={sortBy} onChange={(event) => updateParam('sort', event.target.value)}
          className="w-full rounded-xl border border-gold bg-white px-3 py-2.5 text-sm text-charcoal focus:ring-1 focus:ring-gold">
          <option value="newest">Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>
      </div>
      <button type="button" onClick={clearAllFilters} className="text-sm font-semibold text-midnight underline underline-offset-4 hover:text-logo-blue transition-colors">Clear all filters</button>
    </div>
  );

  return (
    <div id="categories-title" data-nav-section="/shop" className="shop-page mx-auto max-w-7xl px-4 pt-4 pb-4 text-espresso sm:px-6 sm:pt-6 sm:pb-6 lg:px-8">
      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-[max-content_1fr] lg:gap-x-10">
        <div className="mb-4 sm:mb-6 lg:col-start-2 lg:row-start-1">
          <CategoryNav categories={navigation} activeCategory={activeCategory} selectCategory={selectCategory} onCustom={() => setCustomModalOpen(true)} />
        </div>

        <aside aria-label="Product filters" className="hidden w-60 bg-(--shop-soft) lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:-mt-6 lg:block">
          <div className="sticky top-[77px] border-t border-gold bg-(--shop-soft) px-4 pt-5">{filterContent}</div>
        </aside>

        <section id="product-listing" aria-labelledby="all-products-heading" className="min-w-0 lg:col-start-2 lg:row-start-2">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 id="all-products-heading" className="text-2xl sm:text-3xl font-semibold text-midnight">{activeCategory ? activeCategory.name : 'All Products'}</h2>
              <p className="text-xs sm:text-sm text-charcoal mt-0.5 wrap-anywhere">
                {filteredProducts.length} handcrafted {filteredProducts.length === 1 ? 'piece' : 'pieces'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {activeCategory && <button type="button" onClick={() => selectCategory('')} className="hidden text-sm font-semibold text-midnight hover:text-logo-blue underline underline-offset-4 sm:block">View all</button>}
              <button type="button" onClick={() => setFiltersOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-gold bg-(--shop-soft) px-4 py-2.5 text-sm font-semibold text-midnight lg:hidden">
                <SlidersHorizontal className="h-4 w-4" /> Filter &amp; sort
              </button>
            </div>
          </div>

          {applied.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Applied filters">
              {applied.map(([key, label]) => (
                <button type="button" key={key} onClick={() => updateParam(key, '')}
                  aria-label={'Remove filter: ' + label}
                  className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-gold bg-(--shop-soft) px-4 text-xs text-midnight hover:bg-white">
                  <span className="truncate">{label}</span><X size={14} className="shrink-0" />
                </button>
              ))}
            </div>
          )}

          {dataMode === 'connecting' ? <p role="status">Loading products...</p> :
           backendError && !products.length ? <p role="alert">Catalogue unavailable. Retrying...</p> :
           filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-gold bg-white px-6 py-16 text-center">
              <p className="font-semibold text-midnight text-lg">
                {activeCategory === OFFERS_CATEGORY ? 'No active offers match your selection' : 'No products match these filters'}
              </p>
              <p className="mt-2 text-sm text-charcoal">Try adjusting your search, category, or price range.</p>
              <button type="button" onClick={clearAllFilters} className="mt-5 rounded-xl bg-midnight px-5 py-3 text-sm font-semibold text-white hover:bg-deep-navy transition-colors">Clear filters</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
              {filteredProducts.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
        </section>
      </div>

      {filtersOpen && <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filter products">
        <button type="button" aria-label="Close filters" onClick={() => setFiltersOpen(false)} className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-y-0 right-0 w-full max-w-sm overflow-y-auto bg-(--shop-soft)! p-5 shadow-2xl">
          <div className="mb-6 flex items-center justify-between border-b border-gold pb-4">
            <div className="flex items-center gap-2"><SlidersHorizontal className="h-5 w-5 text-midnight"/><h2 className="text-lg font-semibold text-midnight">Filter &amp; sort</h2></div>
            <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="rounded-lg p-2 text-charcoal hover:bg-porcelain"><X className="h-5 w-5"/></button>
          </div>
          {filterContent}
          <button type="button" onClick={() => setFiltersOpen(false)} className="mt-7 w-full rounded-xl bg-midnight py-3 text-sm font-semibold text-white hover:bg-deep-navy transition-colors">Show {filteredProducts.length} products</button>
        </div>
      </div>}

      {customModalOpen && <div role="dialog" aria-label="Custom Product Request" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4">
        <div className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-porcelain p-5 sm:p-6 shadow-2xl">
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <div><h2 className="text-lg font-semibold text-midnight sm:text-xl">Custom Product Request</h2><p className="text-xs text-charcoal">Share your idea with our student makers.</p></div>
            <button type="button" onClick={() => setCustomModalOpen(false)} className="rounded-lg p-2 text-charcoal hover:bg-porcelain" aria-label="Close custom product form"><X className="h-5 w-5" /></button>
          </div>
          <CustomOrderPage embedded />
        </div>
      </div>}
    </div>
  );
}
