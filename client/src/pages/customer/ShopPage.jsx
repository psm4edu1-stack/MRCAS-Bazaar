import { LayoutGrid, Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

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
  const [filtersOpen,setFiltersOpen]=useState(false);
  const { categorySlug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { products, categories, dataMode, backendError, makers: allMakers } = useStore();
  const makers = useMemo(() => allMakers.filter((maker) => maker.consentGiven === true), [allMakers]);
  const urlQuery = searchParams.get('q') || '';
  const [searchQuery, setSearchQuery] = useState(urlQuery);
  useEffect(() => setSearchQuery(urlQuery), [urlQuery]);
  const PRICE_LIMIT = Math.ceil(Math.max(1,...products.map(p=>Number(p.price)||0)));
  const sortBy = searchParams.get('sort') || 'featured';
  const maxPrice = Number(searchParams.get('maxPrice') || PRICE_LIMIT);
  const availability = searchParams.get('availability') || '';
  const navigation = useMemo(() => categories
    .filter(c => products.some(p=>p.status==='active' && p.categorySlug===c.slug) && !c.parentId && !['custom-order','services','offers'].includes(c.slug))
    .map(c => ({ ...c, Icon:PRODUCT_CATEGORIES.find(item => item.slug === c.slug.replace(/^demo-/,''))?.Icon }))
    .sort((a,b) => (a.sortOrder ?? 0)-(b.sortOrder ?? 0)), [categories, products]);
  const activeCategory = categorySlug === 'offers' ? OFFERS_CATEGORY :
    navigation.find((category) => category.slug === categorySlug) || navigation.find(c=>c.slug==='demo-'+categorySlug) || null;


  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (product.status !== 'active' || product.categorySlug === 'services') return false;
      if (activeCategory === OFFERS_CATEGORY) {
        if (!(product.originalPrice > product.price)) return false;
      } else if (activeCategory && product.categorySlug !== activeCategory.slug) return false;

      if (maxPrice < PRICE_LIMIT && Number(product.price) > maxPrice) return false;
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
  }, [products, makers, activeCategory, searchQuery, sortBy, maxPrice, availability,PRICE_LIMIT]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value && !(key === 'maxPrice' && Number(value) >= PRICE_LIMIT)) next.set(key, value);
    else next.delete(key);
    navigate({
      pathname: categorySlug ? `/shop/${categorySlug}` : '/shop',
      search: next.toString(),
    }, { replace:key==='maxPrice'||key==='q', state: { filterEdit: true } });
  };

  const selectCategory = (slug) => {
    const queryString = searchParams.toString();
    navigate({pathname:slug ? '/shop/'+slug : '/shop',search:queryString},
      {replace:true,state:{filterEdit:true}});
  };
  const clearAllFilters = () => navigate('/shop',{replace:true,state:{filterEdit:true}});


  return <section data-nav-section="/shop" className="shop" id="shop"><div className="wrap">
    <div className="section-head">
      <h2>Products</h2>
      <button className="text-btn" onClick={()=>navigate('/custom-order')}>Request a custom creation</button>
    </div>
    <div className="shop-layout">
    <aside className="filter-panel" aria-label="Product filters">
      <button className="filter-toggle" aria-expanded={filtersOpen} aria-controls="shop-controls"
        onClick={()=>setFiltersOpen(!filtersOpen)}>Filters <span aria-hidden="true">{filtersOpen?'−':'+'}</span></button>
      <div id="shop-controls" className="filters" data-open={filtersOpen}>
      <label htmlFor="shop-search">Search products</label>
      <input id="shop-search" aria-label="Search products" type="search" placeholder="Search products…" value={searchQuery} onChange={e=>{setSearchQuery(e.target.value);updateParam('q',e.target.value)}}/>
      <label htmlFor="shop-category">Category</label>
      <select id="shop-category" aria-label="Category" value={activeCategory?.slug||''} onChange={e=>selectCategory(e.target.value)}>
        <option value="">All Products</option>
        {navigation.map(c=><option key={c.id} value={c.slug}>{c.name}</option>)}
        {products.some(p=>p.status==="active" && p.originalPrice>p.price) && <option value="offers">Offers</option>}
      </select>
      <label htmlFor="shop-price">Maximum price (₹)</label>
      <input id="shop-price" type="number" min="0" max={PRICE_LIMIT} value={maxPrice} onChange={e=>updateParam('maxPrice',e.target.value)}/>
      <label htmlFor="shop-availability">Availability</label>
      <select id="shop-availability" aria-label="Availability" value={availability} onChange={e=>updateParam('availability',e.target.value)}>
        <option value="">All availability</option><option value="ready">In stock</option>
        <option value="custom">Made to order</option><option value="out">Out of stock</option>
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
    <CategoryRow categories={navigation} selected={activeCategory?.slug||''} onSelect={selectCategory}/>
    <div role="status" className="resultline">{backendError?'Catalogue unavailable. Retrying…':dataMode==='connecting'?'Loading catalogue…':filteredProducts.length+(filteredProducts.length===1?' product found':' products found')}</div>
    {!backendError && dataMode!=='connecting' && !filteredProducts.length && <div className="empty">No matching products. Try clearing the filters.</div>}
    <div className="products">{filteredProducts.map(p=><Creation key={p.id} product={p}/>)}</div>
    </div>
    </div>
  </div></section>
}
