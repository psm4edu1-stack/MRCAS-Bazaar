import {Guide} from './Guide';
import {deal,listed} from '../../../../shopping.mjs';
import { LayoutGrid, Package } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';

import { useStore } from '../../context/StoreContext';
import Creation from './Creation';

import { OFFERS_CATEGORY, PRODUCT_CATEGORIES } from '../../components/shop/ShopDiscovery';



function CategoryRow({categories,selected,onSelect}) {
  const items=[{slug:'',name:'All Products',Icon:LayoutGrid},...categories];
  return <div className="product-categories" role="group" aria-label="Product categories">
    {items.map(({slug,name,Icon=Package})=>(
      <button type="button" key={slug} aria-pressed={selected===slug}
        onClick={()=>onSelect(slug)}>
        <span><Icon aria-hidden="true" size={24} strokeWidth={1.65}/></span>
        {name}
      </button>
    ))}
  </div>;
}

export default function ShopPage() {
  const location=useLocation();
  const [filtersOpen,setFiltersOpen]=useState(Boolean(location.state?.filtersOpen));
  const {categorySlug: routeCategory} = useParams();
  const navigationType = useNavigationType();
  // Apply each edit immediately. A deferred router render must not undo newer inputs.
  const [{categorySlug,searchParams},setFilters] = useState(()=>({
    categorySlug:routeCategory, searchParams:new URLSearchParams(location.search)
  }));
  useEffect(()=>{
    if (navigationType==='POP' || !location.state?.filterEdit) {
      setFilters({categorySlug:routeCategory,searchParams:new URLSearchParams(location.search)});
    }
  },[location,routeCategory,navigationType]);
  const navigate = useNavigate();
  const { products, categories, dataMode, backendError, makers: allMakers } = useStore();
  const makers = useMemo(() => allMakers.filter((maker) => maker.consentGiven === true && maker.approved === true), [allMakers]);
  const searchQuery = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(searchQuery);
  const searchTimer = useRef(null);
  useEffect(() => { setSearchInput(searchQuery); }, [searchQuery]);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  const PRICE_LIMIT = Math.ceil(Math.max(1,...products.map(p=>Number(p.price)||0)));
  const sortBy = searchParams.get('sort') || 'featured';
  const minPrice = Math.max(0, Number(searchParams.get('minPrice')) || 0);
  const maxPrice = Math.max(0,Number(searchParams.get('maxPrice') || PRICE_LIMIT));
  const availability = searchParams.get('availability') || '';
  const navigation = useMemo(() => categories
    .filter(c => products.some(p=>listed(p) && p.categorySlug===c.slug) && !c.parentId && !['custom-order','services','offers'].includes(c.slug))
    .map(c => ({ ...c, Icon:PRODUCT_CATEGORIES.find(item => item.slug === c.slug.replace(/^demo-/,''))?.Icon }))
    .sort((a,b) => (a.sortOrder ?? 0)-(b.sortOrder ?? 0)), [categories, products]);
  const hasDeals=products.some(p=>deal(p));
  const activeCategory = categorySlug === 'offers' ? OFFERS_CATEGORY :
    navigation.find((category) => category.slug === categorySlug) || navigation.find(c=>c.slug==='demo-'+categorySlug) || null;


  const filteredProducts = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    const list = products.filter((product) => {
      if (!listed(product)) return false;
      if (activeCategory === OFFERS_CATEGORY) {
        if (!deal(product)) return false;
      } else if (activeCategory && product.categorySlug !== activeCategory.slug) return false;

      if (Number(product.price) < minPrice || Number(product.price) > maxPrice) return false;
      const stock=product.type!=='ready' ? 'custom' : Number(product.stockQty)>0 ? 'ready':'out';
      if (availability && availability!==stock) return false;
      if (query) {
        const searchable = `${product.name} ${product.category} ${product.subcategory} ${makers.find((maker) => maker.id === product.makerId)?.name || ''} ${product.shortDescription}`.toLowerCase();
        if (!searchable.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    if (sortBy === 'price-desc') return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if(sortBy==='newest') return list.sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
    return list.sort((a,b) => Number(!!b.featured)-Number(!!a.featured) ||
      (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
  }, [products, makers, activeCategory, searchInput, sortBy, minPrice, maxPrice, availability,PRICE_LIMIT]);

  const applyFilters = (slug, params, replace=true) => {
    setFilters({categorySlug:slug, searchParams:params});
    navigate({pathname:slug ? '/shop/'+slug : '/shop',search:params.toString()},
      {replace,state:{filterEdit:true,filtersOpen}});
  };
  const updateParam = (key,value) => {
    const next = new URLSearchParams(searchParams);
    if(value!=='') next.set(key,value);
    else next.delete(key);
    applyFilters(categorySlug,next,['q','minPrice','maxPrice'].includes(key));
  };
  const selectCategory = slug=>applyFilters(slug,searchParams);
  const clearAllFilters = () => {
    clearTimeout(searchTimer.current);
    setSearchInput('');
    applyFilters('', new URLSearchParams());
  };
  const handleSearchChange = (value) => {
    setSearchInput(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      updateParam('q', value);
    }, 150);
  };

  return <section data-nav-section="/shop" className="shop" id="shop"><div className="wrap">
    <div className="section-head">
      <h2>Products</h2>
      <Guide/>
    </div>
    <div className="shop-layout">
    <aside className="filter-panel" aria-label="Product filters">
      <button className="filter-toggle" aria-expanded={filtersOpen} aria-controls="shop-controls"
        onClick={()=>setFiltersOpen(!filtersOpen)}>Filters <span aria-hidden="true">{filtersOpen?'−':'+'}</span></button>
      <div id="shop-controls" className="filters" data-open={filtersOpen}>
      <label htmlFor="shop-search">Search products</label>
      <input id="shop-search" aria-label="Search products" type="search" placeholder="Search products…" value={searchInput} onChange={e=>handleSearchChange(e.target.value)}/>
      <label htmlFor="shop-category">Category</label>
      <select id="shop-category" aria-label="Category" value={activeCategory?.slug||''} onChange={e=>selectCategory(e.target.value)}>
        <option value="">All Products</option>
        {navigation.map(c=><option key={c.id} value={c.slug}>{c.name}</option>)}
        {hasDeals && <option value="offers">Offers</option>}
      </select>
      <label htmlFor="shop-min">Minimum price (&#8377;)</label>
      <input id="shop-min" type="number" min="0" max={PRICE_LIMIT} placeholder="0" value={searchParams.get('minPrice')||''} onChange={e=>updateParam('minPrice',e.target.value)}/>
      <label htmlFor="shop-price">Maximum price (₹)</label>
      <input id="shop-price" type="number" min="0" max={PRICE_LIMIT} placeholder={String(PRICE_LIMIT)} value={searchParams.get('maxPrice')||''} onChange={e=>updateParam('maxPrice',e.target.value)}/>
      <label htmlFor="shop-availability">Availability</label>
      <select id="shop-availability" aria-label="Availability" value={availability} onChange={e=>updateParam('availability',e.target.value)}>
        <option value="">All availability</option><option value="ready">In stock</option>
        <option value="out">Out of stock</option>
      </select>
      <label htmlFor="shop-sort">Sort products</label>
      <select id="shop-sort" aria-label="Sort products" value={sortBy} onChange={e=>updateParam('sort',e.target.value)}>
        <option value="featured">Featured</option><option value="newest">Newest</option><option value="name">Name A–Z</option>
        <option value="price-asc">Price low to high</option><option value="price-desc">Price high to low</option>
      </select>
      <button className="text-btn" onClick={clearAllFilters}>Clear Filters</button>
      </div>
    </aside>
    <div className="catalogue">
    <CategoryRow categories={hasDeals?[...navigation,OFFERS_CATEGORY]:navigation} selected={activeCategory?.slug||''} onSelect={selectCategory}/>
    <div role="status" className="resultline">{backendError?'Catalogue unavailable. Retrying…':dataMode==='connecting'?'Loading catalogue…':filteredProducts.length+(filteredProducts.length===1?' product found':' products found')}</div>
    {!backendError && dataMode!=='connecting' && !filteredProducts.length && <div className="empty"><p>{minPrice>maxPrice?'Minimum price exceeds maximum price.':'No products match. Try a different name or a wider price range.'}</p><button className="text-btn" onClick={clearAllFilters}>Clear all filters</button></div>}
    <div className="products">{filteredProducts.map(p=><Creation key={p.id} product={p}/>)}</div>
    </div>
    </div>
  </div></section>
}
