import { useEffect, useMemo, useState } from 'react';
import { Camera, Globe, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

const STUDIO_IMAGES = [
  { label: 'Kundan Bangles', value: '/images/kundan-bangles.svg' },
  { label: 'Chenille Flowers', value: '/images/chenille-flowers.svg' },
  { label: 'Jute Runner & Wall Hanger', value: '/images/jute-runner.svg' },
  { label: 'Mandala Canvas', value: '/images/mandala-art.svg' },
  { label: 'Crochet Pouch', value: '/images/crochet-pouch.svg' },
  { label: 'Hand-Painted Saree', value: '/images/handpainted-saree.svg' },
  { label: 'Hair Clips & Scrunchies', value: '/images/accessories-clips.svg' },
  { label: 'Embroidered Gift', value: '/images/embroidery-gift.svg' },
];

export default function ProductsPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [makers, setMakers] = useState([]);
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState(null); // 'core' | 'media' | 'seo'
  const [editing, setEditing] = useState(null);

  const [coreForm, setCoreForm] = useState({
    name: '',
    category: 'Home Décor',
    subcategory: 'Chenille Flowers',
    price: 299,
    type: 'ready',
    stockQty: 10,
    sizes: 'Standard',
    colours: 'Classic',
    makerName: 'Priyadharshini S.',
    image: '/images/chenille-flowers.svg',
    shortDescription: '',
    status: 'active',
  });

  const [mediaForm, setMediaForm] = useState({
    image: '',
    altText: '',
    videoUrl: '',
    photographerName: '',
  });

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
      const [prodRes, catRes, makerRes] = await Promise.all([
        adminRequest('/admin/products'),
        adminRequest('/admin/categories'),
        adminRequest('/admin/makers'),
      ]);
      setProducts(prodRes.products || []);
      setCategories((catRes.categories || []).filter((c) => c.slug !== 'services'));
      setMakers((makerRes.makers || []).filter((m) => m.department === 'CDFT'));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.category} ${p.subcategory} ${p.makerName}`.toLowerCase().includes(q)
    );
  }, [products, search]);

  const openCoreModal = (product = null) => {
    setEditing(product);
    if (product) {
      setCoreForm({
        name: product.name,
        category: product.category,
        subcategory: product.subcategory || '',
        price: product.price,
        type: product.type,
        stockQty: product.stockQty,
        sizes: (product.sizes || []).join(', '),
        colours: (product.colours || []).join(', '),
        makerName: product.makerName,
        image: product.image,
        shortDescription: product.shortDescription || '',
        status: product.status || 'active',
      });
    } else {
      setCoreForm({
        name: '',
        category: 'Home Décor',
        subcategory: 'Chenille Flowers',
        price: 299,
        type: 'ready',
        stockQty: 10,
        sizes: 'Standard',
        colours: 'Classic',
        makerName: makers[0]?.name || 'Priyadharshini S.',
        image: '/images/chenille-flowers.svg',
        shortDescription: '',
        status: 'active',
      });
    }
    setModalMode('core');
  };

  const openMediaModal = (product) => {
    setEditing(product);
    setMediaForm({
      image: product.image || '/images/hero-craft.svg',
      altText: product.images?.[0]?.alt || product.name,
      videoUrl: product.videoUrl || '',
      photographerName: product.photographerName || 'Aravindhan V.',
    });
    setModalMode('media');
  };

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

  const handleSaveCore = async (e) => {
    e.preventDefault();
    const payload = {
      ...coreForm,
      price: Number(coreForm.price),
      stockQty: Number(coreForm.stockQty),
      sizes: coreForm.sizes.split(',').map((s) => s.trim()).filter(Boolean),
      colours: coreForm.colours.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editing) {
        const res = await adminRequest(`/admin/products/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => prev.map((p) => (p.id === editing.id ? res.product : p)));
        showToast(`Updated "${res.product.name}"`);
      } else {
        const res = await adminRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setProducts((prev) => [res.product, ...prev]);
        showToast(`Created "${res.product.name}"`);
      }
      setModalMode(null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveMedia = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest(`/admin/products/${editing.id}/media`, {
        method: 'PATCH',
        body: JSON.stringify({
          image: mediaForm.image,
          images: [{ url: mediaForm.image, alt: mediaForm.altText }],
          videoUrl: mediaForm.videoUrl,
          photographerName: mediaForm.photographerName,
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === editing.id ? res.product : p)));
      showToast(`Updated media for "${res.product.name}"`);
      setModalMode(null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveSeo = async (e) => {
    e.preventDefault();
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
    }
  };

  const handleDelete = async (product) => {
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

        {canCreateEditCore && (
          <button
            type="button"
            onClick={() => openCoreModal(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">Stock</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.image}
                        alt={p.name}
                        className="h-11 w-11 rounded-lg object-cover border border-slate-200 bg-slate-50 shrink-0"
                      />
                      <div>
                        <p className="font-semibold text-navy-950">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          Maker: {p.makerName} &bull; Photo: {p.photographerName}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{p.category}</td>
                  <td className="px-5 py-3.5 font-semibold text-navy-950">{formatINR(p.price)}</td>
                  <td className="px-5 py-3.5">{p.stockQty}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${
                        p.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {p.status}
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
      </div>

      {/* Core Product Modal (Super Admin / CDFT) */}
      {modalMode === 'core' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-navy-950">
                {editing ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button type="button" onClick={() => setModalMode(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveCore} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={coreForm.name}
                  onChange={(e) => setCoreForm({ ...coreForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={coreForm.category}
                    onChange={(e) => setCoreForm({ ...coreForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subcategory</label>
                  <input
                    type="text"
                    value={coreForm.subcategory}
                    onChange={(e) => setCoreForm({ ...coreForm, subcategory: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={coreForm.price}
                    onChange={(e) => setCoreForm({ ...coreForm, price: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={coreForm.stockQty}
                    onChange={(e) => setCoreForm({ ...coreForm, stockQty: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sizes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={coreForm.sizes}
                    onChange={(e) => setCoreForm({ ...coreForm, sizes: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Colours (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={coreForm.colours}
                    onChange={(e) => setCoreForm({ ...coreForm, colours: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Maker</label>
                  <select
                    value={coreForm.makerName}
                    onChange={(e) => setCoreForm({ ...coreForm, makerName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {makers.map((m) => (
                      <option key={m.id} value={m.name}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={coreForm.status}
                    onChange={(e) => setCoreForm({ ...coreForm, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="active">Active (Published)</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Studio Image</label>
                <select
                  value={coreForm.image}
                  onChange={(e) => setCoreForm({ ...coreForm, image: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  {STUDIO_IMAGES.map((img) => (
                    <option key={img.value} value={img.value}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={coreForm.shortDescription}
                  onChange={(e) => setCoreForm({ ...coreForm, shortDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-navy-800 text-white font-semibold"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VisCom Media Modal */}
      {modalMode === 'media' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-navy-950">VisCom Media &amp; Credits</h2>
              <button type="button" onClick={() => setModalMode(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveMedia} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Image Asset / URL
                </label>
                <select
                  value={mediaForm.image}
                  onChange={(e) => setMediaForm({ ...mediaForm, image: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                >
                  {STUDIO_IMAGES.map((img) => (
                    <option key={img.value} value={img.value}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Image Alt Text (Required for SEO &amp; Accessibility) *
                </label>
                <input
                  type="text"
                  required
                  value={mediaForm.altText}
                  onChange={(e) => setMediaForm({ ...mediaForm, altText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                type="submit"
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
              <button type="button" onClick={() => setModalMode(null)}>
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
                type="submit"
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
