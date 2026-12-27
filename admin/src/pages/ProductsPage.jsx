import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, Globe, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

import DocumentProducts from './DocumentProducts';
import ProductPhotos, { submitProduct } from './ProductPhotos';

const numeric = ['price','stockQty','compareAtPrice','leadTimeDays'];
const formValues = p => ({
  ...Object.fromEntries(['name','category','longDescription','careInstructions','material',
    'dimensions','type','makerId',...numeric].map(k => [k,p[k] ?? ''])),
  sizes:(p.sizes || []).join(', '), colours:(p.colours || []).join(', '), featured:!!p.featured,
});
const stock = p => p.type === 'custom' ? 'Made to order' : p.stockQty == null ? 'Unknown' :
  !p.stockQty ? 'Out of stock' : p.stockQty <= (p.lowStockThreshold ?? 5) ? 'Low stock' : 'In stock';
const labels = { draft:'Draft', active:'Published', archived:'Archived' };
const fieldStyle = 'block w-full mt-1 bg-white border border-slate-300 rounded-lg px-3 py-2 font-normal focus:outline-gold aria-invalid:ring-2 aria-invalid:ring-red-700';

const istDate = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });

function offerStatus(offer, today) {
  if (!offer.enabled) return 'Disabled';
  if (today < offer.startDate) return 'Scheduled';
  if (today > offer.endDate) return 'Expired';
  return 'Active';
}

export default function ProductsPage() {
  const [today, setToday] = useState(istDate);
  useEffect(() => {
    const timer = setInterval(() => setToday(istDate()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [offer, setOffer] = useState(null);
  const { admin } = useAdminAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [makers, setMakers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState(null); // 'core' | 'media' | 'seo'
  const [editing, setEditing] = useState(null);

  const [coreForm,setCoreForm] = useState({});
  const [mediaForm,setMediaForm] = useState({});
  const [photos,setPhotos] = useState([]);
  const [busy,setBusy] = useState(false);
  const [progress,setProgress] = useState(0);
  const [load,setLoad] = useState('Loading catalogue...');
  const [config,setConfig] = useState({});
  const [filters,setFilters] = useState({ category:'', status:'', availability:'', sort:'Newest' });
  const [page,setPage] = useState(1);
  const editor = useRef(null);
  const [optionsOpen,setOptionsOpen] = useState(false);
  const [errors,setErrors] = useState({});
  const [dirty,setDirty] = useState(false);

  useEffect(() => {
    if (modalMode === 'core') editor.current.showModal();
  },[modalMode]);

  useEffect(() => {
    if (!dirty || modalMode !== 'core') return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty,modalMode]);

  function closeEditor() {
    if (!busy && (!dirty || window.confirm('Discard unsaved product changes?'))) setModalMode(null);
  }

  const [seoForm, setSeoForm] = useState({
    seoTitle: '',
    metaDescription: '',
    slug: '',
    bestseller: false,
  });

  const canCreateEditCore = ['super_admin', 'cdft_admin'].includes(admin?.role);
  const canDelete = admin?.role === 'super_admin';
  const canEditMedia = ['super_admin', 'viscom_admin'].includes(admin?.role);
  const canEditSeo = ['super_admin', 'marketing_admin'].includes(admin?.role);

  const loadAll = async () => {
    try {
      const data = await adminRequest('/admin/products');
      setProducts(data.products);
      setCategories(data.categories.filter(c => c.slug !== 'services' && !c.parentId));
      setMakers(data.makers);
      setConfig({mode:data.mode,maxBytes:data.maxBytes,documentReview:data.documentReview});
      setLoad('');
    } catch (err) {
      setLoad(err.message);
      showToast(err.message,'error');
    }
  };
  useEffect(() => { loadAll(); },[]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = products.filter(p =>
      [p.name,p.category,p.subcategory,p.makerName,p.sku].join(' ').toLowerCase().includes(q) &&
      (!filters.category || filters.category === p.category) &&
      (!filters.status || filters.status === labels[p.status]) &&
      (!filters.availability || filters.availability === stock(p)));
    const date = p => Date.parse(p.createdAt) || 0;
    return result.sort((a,b) => {
      switch (filters.sort) {
        case 'Oldest': return date(a)-date(b);
        case 'Price': return (a.price ?? Infinity)-(b.price ?? Infinity);
        case 'Name': return a.name.localeCompare(b.name);
        default: return date(b)-date(a);
      }
    });
  },[products,search,filters]);
  const pages = Math.max(1,Math.ceil(filtered.length/10));
  const current = Math.min(page,pages);

  function openCoreModal(product,duplicate=false) {
    const p = product || {};
    setOffer(duplicate ? null : p.offer ?? null);
    setEditing(duplicate ? null : product);
    setErrors({});
    setDirty(false);
    setOptionsOpen(false);
    setPhotos(duplicate ? [] : existingPhotos(p));
    const values = formValues(p);
    if (!product) values.type = 'ready';
    if (duplicate) Object.assign(values,{name:p.name+' copy',stockQty:'',featured:false});
    setCoreForm(values);
    setModalMode('core');
  }

  function reviewDocumentProduct(item, images) {
    const normalize = name => name.replace(/^\[Demo\]\s*/i,'').normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const matches = categories.filter(c => c.isActive && normalize(c.name) === normalize(item.category));
    const category = matches.find(c => !/^\[Demo\]/i.test(c.name)) || matches[0];
    openCoreModal(null);
    setCoreForm(formValues({
      name:item.name, category:category?.name, longDescription:item.longDescription,
      material:item.material, careInstructions:item.careInstructions,
      colours:item.colour ? [item.colour] : [],
    }));
    setPhotos(images);
    setDirty(true);
  }

  function existingPhotos(p) {
    return p.images?.length ? p.images : p.image ? [{url:p.image,alt:p.name}] : [];
  }
  function openMediaModal(p) {
    setEditing(p);
    setPhotos(existingPhotos(p));
    setMediaForm({ videoUrl:p.videoUrl || '', photographerName:p.photographerName || '' });
    setModalMode('media');
  }

  const openSeoModal = (product) => {
    setEditing(product);
    setSeoForm({
      seoTitle: product.seoTitle || '',
      metaDescription: product.metaDescription || '',
      slug: product.slug || '',
      bestseller: Boolean(product.bestseller),
    });
    setModalMode('seo');
  };

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const media = modalMode === 'media';
    const payload = { version:editing?.updatedAt };
    if (media) Object.assign(payload,mediaForm);
    else {
      const status = e.nativeEvent.submitter?.value || editing?.status || 'draft';
      const missing = {};
      if (!coreForm.name.trim()) missing.name = 'Enter a product name.';
      if (status === 'active') {
        if (!coreForm.category) missing.category = 'Choose a category.';
        if (!coreForm.longDescription.trim()) missing.longDescription = 'Describe this product.';
        if (!photos.length) missing.photos = 'Add at least one photograph.';
        if (coreForm.price === '') missing.price = 'Enter a selling price.';
        if (coreForm.type !== 'custom' && coreForm.stockQty === '') missing.stockQty = 'Enter a quantity for ready stock.';
      }
      if (coreForm.compareAtPrice !== '' && (coreForm.price === '' || Number(coreForm.compareAtPrice) < Number(coreForm.price))) {
        missing.compareAtPrice = 'Set a price and use a compare-at price at least as high.';
        setOptionsOpen(true);
      }
      setErrors(missing);
      if (Object.keys(missing).length) {
        const key = Object.keys(missing)[0];
        const target = editor.current.querySelector(key === 'photos' ? '[type=file]' : '[name='+key+']');
        requestAnimationFrame(() => {
          target?.scrollIntoView({block:'center'});
          target?.focus({preventScroll:true});
        });
        return;
      }
      const previous = formValues(editing || {});
      // Only send edits. The API retains hidden metadata and previously confirmed values.
      for (const [key,value] of Object.entries(coreForm)) {
        if (previous[key] === value) continue;
        if (key === 'stockQty' && coreForm.type === 'custom') continue;
        if (key === 'leadTimeDays' && coreForm.type !== 'custom') continue;
        if (numeric.includes(key)) payload[key] = value === '' ? null : Number(value);
        else if (['sizes','colours'].includes(key)) payload[key] = value.split(',').map(x=>x.trim()).filter(Boolean);
        else if (['type','makerId'].includes(key)) payload[key] = value || null;
        else payload[key] = value;
      }
      if (status === 'active' && !coreForm.type) payload.type = 'ready';
      payload.status = status;
      if (JSON.stringify(offer) !== JSON.stringify(editing?.offer ?? null))
        payload.offer = offer && { ...offer, price:Number(offer.price) };
    }
    const changedPhotos = !editing || JSON.stringify(photos) !== JSON.stringify(existingPhotos(editing));
    setBusy(true);
    setProgress(0);
    try {
      const p = await submitProduct(editing ? '/'+editing.id+(media ? '/media' : '') : '',
        editing ? 'PATCH' : 'POST',payload,changedPhotos ? photos : undefined,setProgress);
      setProducts(prev => editing ? prev.map(x => x.id === p.id ? p : x) : [p,...prev]);
      showToast(p.name+': '+labels[p.status] + (config.documentReview && p.status==='active'
        ? '. Refresh the shop or wait up to 10 seconds.' : ''));
      setModalMode(null);
    } catch (err) { setErrors({server:err.message}); showToast(err.message,'error'); }
    finally { setBusy(false); }
  }

  function field(key,label,kind='text',options=[]) {
    const props = { className:fieldStyle, value:coreForm[key], name:key,
      'aria-invalid':!!errors[key], 'aria-describedby':errors[key] ? key+'-error' : undefined,
      onChange:e => {
        setCoreForm({...coreForm,[key]:e.target.value});
        setErrors({...errors,[key]:null,...(key==='type'?{stockQty:null}:{}),server:null});
      } };
    return <label className={'font-medium min-w-0 '+(kind==='area' ? 'sm:col-span-2' : '')}>{label}
      {kind==='area' ? <textarea {...props} rows={key==='longDescription' ? 3 : 2} maxLength={key==='longDescription'?5000:1000}/> :
       kind==='select' ? <select {...props}>{options.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select> :
       <input {...props} type={numeric.includes(key)?'number':'text'} min="0" minLength={key==='name'?2:undefined}
         maxLength={key==='name'?160:undefined} step={['price','compareAtPrice'].includes(key)?'0.01':'1'}/>}
      {errors[key] && <span id={key+'-error'} className="text-xs text-red-800">{errors[key]}</span>}
    </label>;
  }

  const handleSaveSeo = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await adminRequest(`/admin/products/${editing.id}/seo`, {
        method: 'PATCH',
        body: JSON.stringify(seoForm),
      });
      setProducts((prev) => prev.map((p) => (p.id === editing.id ? res.product : p)));
      showToast(`Updated SEO/Bestseller for "${res.product.name}"`);
      setModalMode(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally { setBusy(false); }
  };

  const handleDelete = async (product) => {
    if (!window.confirm('Remove '+product.name+' from the catalogue? Its record and photos will be retained.')) return;
    try {
      await adminRequest(`/admin/products/${product.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      showToast(`Deleted "${product.name}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Product Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {canCreateEditCore
              ? 'Create, edit, and archive products synced live to the Customer Storefront.'
              : canEditMedia
                ? 'VisCom Media Workspace: Upload/replace product photos, alt text, videos & credits.'
                : 'Marketing SEO Workspace: Manage SEO titles, meta descriptions, slugs & bestsellers.'}
          </p>
        </div>

        {canCreateEditCore && !load && (
          <button
            type="button"
            onClick={() => openCoreModal(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        )}
      </div>

      {config.documentReview && canCreateEditCore && !load &&
        <DocumentProducts products={products} onReview={reviewDocumentProduct} />}

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search products..." aria-label="Search products"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
        {Object.entries({category:categories.map(c=>c.name),status:Object.values(labels),
          availability:['Unknown','In stock','Low stock','Out of stock','Made to order'],sort:['Newest','Oldest','Price','Name']})
          .map(([key,items])=><select key={key} aria-label={key} className="text-sm min-w-0 border border-slate-200 rounded-xl px-2 py-2"
            value={filters[key]} onChange={e=>{setFilters({...filters,[key]:e.target.value}); setPage(1);}}>
            {key!=='sort' && <option value="">All: {key}</option>}
            {items.map(item=><option key={item}>{item}</option>)}
          </select>)}
        </div>
        {config.mode==='demo_store' && <p className="text-xs text-slate-600 mt-3">Local demonstration catalogue only. Not connected to Supabase.</p>}
      </div>

      {load ? <p role="status">{load} <button className="underline" onClick={loadAll}>Retry</button></p> :
        !filtered.length && <p>No matching products.</p>}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Stock</th><th>Type</th><th>Updated</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.slice((current-1)*10,current*10).map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images?.[0]?.thumbnail || p.image || undefined}
                        alt={p.name}
                        className="h-11 w-11 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div>
                        <p className="font-semibold text-navy-950">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          Maker: {p.makerName || '-'} &bull; Photo: {p.photographerName || '-'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{p.category}</td>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">
                    {p.price == null ? 'Not set' : formatINR(p.price)}
                    {p.offer && <small className="block text-xs font-medium">
                      {offerStatus(p.offer, today)} · {formatINR(p.offer.price)}
                    </small>}
                  </td>
                  <td className="px-5 py-3.5"> {p.stockQty ?? '-'} <small className="block">{stock(p)}</small></td>
                  <td className="px-3">{p.type==='ready'?'Ready to ship':p.type==='custom'?'Made to order':'-'}</td>
                  <td className="px-3">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : '-'}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                        p.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {labels[p.status]}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      {canCreateEditCore && (
                        <button
                          type="button"
                          onClick={() => openCoreModal(p)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-navy-50 hover:text-navy-800"
                          title="Edit product"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {canCreateEditCore && <>
                        <button className="text-xs underline p-1" onClick={()=>openCoreModal(p,true)}>Duplicate</button>
                        {p.status!=='archived' && <button className="text-xs underline p-1" disabled={busy} onClick={async()=>{
                          setBusy(true);
                          try {
                            const {product} = await adminRequest('/admin/products/'+p.id,{method:'PATCH',body:JSON.stringify({status:'archived',version:p.updatedAt})});
                            setProducts(prev=>prev.map(x=>x.id===p.id?product:x));
                            showToast('Product archived');
                          } catch(err) { showToast(err.message,'error'); } finally { setBusy(false); }
                        }}>Archive</button>}
                      </>}
                      {canEditMedia && (
                        <button
                          type="button"
                          onClick={() => openMediaModal(p)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                          title="Edit photography & media"
                        >
                          <Camera className="h-4 w-4" />
                        </button>
                      )}
                      {canEditSeo && (
                        <button
                          type="button"
                          onClick={() => openSeoModal(p)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                          title="Edit SEO & bestseller"
                        >
                          <Globe className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          title="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-end gap-4 p-3 text-sm">
          <button disabled={current<=1} onClick={()=>setPage(current-1)}>Previous</button>
          {current} / {pages}
          <button disabled={current>=pages} onClick={()=>setPage(current+1)}>Next</button>
        </div>
      </div>

      {/* Core Product Modal (Super Admin / CDFT) */}
      {modalMode === 'core' && (
        <dialog ref={editor} aria-labelledby="editor-title" onCancel={e=>{e.preventDefault();closeEditor();}}
          className="m-auto w-[calc(100%-1.5rem)] max-w-3xl max-h-[94dvh] rounded-2xl bg-white shadow-xl backdrop:bg-black/50 text-midnight">
          <form onSubmit={save} onChange={()=>setDirty(true)} onInvalid={e=>{
            if (e.target.closest('#additional-options')) {
              const input = e.target;
              setOptionsOpen(true);
              requestAnimationFrame(()=>input.focus());
            }
          }} className="flex flex-col max-h-[94dvh] text-sm">
            <header className="flex items-center justify-between px-5 sm:px-7 py-3 border-b border-slate-200">
              <div>
                <h2 id="editor-title">{editing ? 'Edit Product' : 'Add New Product'}</h2>
                <p className="text-xs text-slate-600">* Required to publish. A name is enough for a draft.</p>
              </div>
              <button type="button" disabled={busy} aria-label="Close editor" onClick={closeEditor} className="p-2 rounded-full hover:bg-ivory">
                <X className="size-5" />
              </button>
            </header>
            <div className="overflow-y-auto min-h-0 px-5 sm:px-7 py-5 space-y-5">
              <section className="grid gap-3 sm:grid-cols-2">
                <h3 className="sm:col-span-2 font-semibold text-lg">Basic Information</h3>
                {field('name','Product name *')}
                {field('category','Category *','select',[['','Select category'],...categories.map(c=>[c.name,c.name])])}
                {field('longDescription','Product description *','area')}
              </section>
              {editing && !canEditMedia ? <p>Existing photos are managed by VisCom or Super Admin.</p> :
                <ProductPhotos photos={photos} setPhotos={next=>{setDirty(true);setPhotos(next);setErrors({...errors,photos:null});}}
                  maxBytes={config.maxBytes} requiredForPublish/>}
              {errors.photos && <p className="text-red-800" role="alert">{errors.photos}</p>}
              <section className="grid gap-3 sm:grid-cols-2">
                <h3 className="sm:col-span-2 font-semibold text-lg">Pricing and Inventory</h3>
                {field('price','Price (INR) *')}
                {field('type','Product type','select',[['','Unspecified (draft)'],['ready','Ready to Ship'],['custom','Made to Order']])}
                {coreForm.type === 'custom' ? field('leadTimeDays','Preparation time (days)') :
                  field('stockQty',coreForm.type ? 'Stock quantity *' : 'Stock quantity')}
                <div className="self-end py-2 text-sm">Availability: <strong>{stock({...coreForm,
                  lowStockThreshold:editing?.lowStockThreshold,stockQty:coreForm.stockQty===''?null:Number(coreForm.stockQty)})}</strong>
                  {!coreForm.type && <p className="text-xs">Publishing defaults to Ready to Ship.</p>}
                </div>
              </section>
              <section className="grid gap-3 sm:grid-cols-2 border-t border-slate-200 pt-4">
                <h3 className="sm:col-span-2 font-semibold text-lg">Product Specifications <span className="text-xs font-normal text-slate-500">Optional</span></h3>
                {field('material','Material')}
                {field('colours','Colours (comma-separated)')}
                {field('careInstructions','Care instructions','area')}
                {field('makerId','Maker / Department','select',[['','Not assigned'],...makers.map(m=>[m.id,m.name+' / '+m.department])])}
              </section>
              <div className="border-t border-slate-200">
                <button type="button" className="flex w-full justify-between items-center py-4 font-semibold text-base"
                  aria-controls="additional-options" aria-expanded={optionsOpen} onClick={()=>setOptionsOpen(!optionsOpen)}>
                  Additional Options
                  <ChevronDown className={'size-5 motion-safe:transition-transform '+(optionsOpen?'rotate-180':'')}/>
                </button>
                <div id="additional-options" inert={optionsOpen?undefined:''}
                  className={'grid motion-safe:transition-[grid-template-rows] duration-200 '+(optionsOpen?'grid-rows-[1fr]':'grid-rows-[0fr]')}>
                  <div className={optionsOpen ? "min-h-0 overflow-hidden" : "min-h-0 invisible overflow-hidden"}>
                    <div className="grid gap-4 sm:grid-cols-2 p-1">
                      {field('dimensions','Dimensions')}
                      {field('sizes','Sizes (comma-separated)')}
                      <label className="flex gap-2 items-center"><input type="checkbox" checked={coreForm.featured}
                        onChange={e=>setCoreForm({...coreForm,featured:e.target.checked})}/> Featured product</label>
                      {field('compareAtPrice','Compare-at price (INR)')}
              <fieldset className="sm:col-span-2 rounded-xl border border-slate-200 p-3 text-sm">
                  <legend className="px-1 font-semibold">Product offer</legend>
                  {!offer ? (
                    <button type="button" className="underline" onClick={() => {setDirty(true);setOffer({
                      enabled: true, price: '', startDate: today, endDate: today,
                    });}}>Add offer</button>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label><input type="checkbox" checked={offer.enabled}
                          onChange={e => setOffer({ ...offer, enabled: e.target.checked })} /> Enable offer</label>
                        <span>{offerStatus(offer, today)}</span>
                        <button type="button" className="underline" onClick={() => {setDirty(true);setOffer(null);}}>Remove offer</button>
                      </div>
                      <div className="my-3 grid gap-2 sm:grid-cols-3">
                        <label>Offer price (₹)
                          <input required type="number" min="0" step="0.01" max={(coreForm.price - 0.01).toFixed(2)}
                            className="block w-full rounded-lg border p-2" value={offer.price}
                            onChange={e => setOffer({ ...offer, price: e.target.value })} />
                        </label>
                        <label>Start date
                          <input required type="date" className="block w-full rounded-lg border p-2" value={offer.startDate}
                            onChange={e => setOffer({ ...offer, startDate: e.target.value })} />
                        </label>
                        <label>End date
                          <input required type="date" min={offer.startDate} className="block w-full rounded-lg border p-2" value={offer.endDate}
                            onChange={e => setOffer({ ...offer, endDate: e.target.value })} />
                        </label>
                      </div>
                      <p className="text-xs">Both dates inclusive (IST).
                        {offer.price !== '' && Number(offer.price) < Number(coreForm.price) &&
                          ` Discount: ${Number(((coreForm.price - offer.price) / coreForm.price * 100).toFixed(2))}%`}
                      </p>
                    </>
                  )}
                </fieldset>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <footer className="shrink-0 bg-white px-4 py-3 border-t border-slate-200">
              {busy && <progress aria-label="Upload progress" className="w-full accent-midnight" max="100" value={progress}/>}
              {errors.server && <p role="alert" className="text-red-800 mb-2">{errors.server}</p>}
              <fieldset disabled={busy} className="flex flex-wrap gap-2 justify-end items-center disabled:opacity-60">
                {editing?.status==='active' ? <>
                  <button className="bg-midnight text-white rounded-lg px-4 py-3 hover:ring-2 hover:ring-gold" value="active">Save Changes</button>
                  <button className="border border-gold rounded-lg px-4 py-3 hover:bg-ivory" value="draft">Unpublish</button>
                </> : <>
                  {editing?.status==='archived' && <button className="underline p-2" value="archived">Save Changes</button>}
                  <button className="border border-gold rounded-lg px-3 py-3 hover:bg-ivory" value="draft">Save as Draft</button>
                  <button className="bg-midnight text-white rounded-lg px-3 py-3 hover:ring-2 hover:ring-gold" value="active">Publish Product</button>
                </>}
              </fieldset>
            </footer>
          </form>
        </dialog>
      )}

      {/* VisCom Media Modal */}
      {modalMode === 'media' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-navy-950">VisCom Media &amp; Credits</h2>
              <button type="button" disabled={busy} aria-label="Close editor" onClick={() => setModalMode(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={save} className="space-y-4 text-sm">
              {editing && !canEditMedia ? <p className="sm:col-span-2">Existing photos are managed by VisCom or Super Admin.</p> :
                <ProductPhotos {...{photos,setPhotos,maxBytes:config.maxBytes}}/>}
              {busy && <progress aria-label="Upload progress" max="100" value={progress}/>}
              <div><label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Video / Reel URL (optional)
                </label>
                <input
                  type="text"
                  value={mediaForm.videoUrl}
                  onChange={(e) => setMediaForm({ ...mediaForm, videoUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Photographer Credit (VisCom)
                </label>
                <input
                  type="text"
                  value={mediaForm.photographerName}
                  onChange={(e) => setMediaForm({ ...mediaForm, photographerName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="submit" disabled={busy}
                className="w-full py-2.5 rounded-xl bg-navy-800 text-white font-semibold"
              >
                Update Photography
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Marketing SEO Modal */}
      {modalMode === 'seo' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-navy-950">SEO &amp; Bestseller Settings</h2>
              <button type="button" disabled={busy} aria-label="Close editor" onClick={() => setModalMode(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveSeo} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">URL Slug</label>
                <input
                  type="text"
                  value={seoForm.slug}
                  onChange={(e) => setSeoForm({ ...seoForm, slug: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SEO Title</label>
                <input
                  type="text"
                  value={seoForm.seoTitle}
                  onChange={(e) => setSeoForm({ ...seoForm, seoTitle: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Meta Description
                </label>
                <textarea
                  rows={3}
                  value={seoForm.metaDescription}
                  onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seoForm.bestseller}
                  onChange={(e) => setSeoForm({ ...seoForm, bestseller: e.target.checked })}
                  className="accent-navy-800"
                />
                Feature as Bestseller
              </label>
              <button
                type="submit" disabled={busy}
                className="w-full py-2.5 rounded-xl bg-navy-800 text-white font-semibold"
              >
                Save SEO Metadata
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
