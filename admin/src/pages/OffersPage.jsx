import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useToast } from '../context/ToastContext';

const emptyForm = {
    productIds: [],
    isActive: true,
    badge: 'Festive Offer',
    title: '',
    subtitle: '',
    discountType: 'percent',
    discountValue: 0,
    startDate: '',
    endDate: '',
    to: '/shop',
    image: '/images/kundan-bangles.svg',
};

export default function OffersPage() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });

  useEffect(() => {
    adminRequest('/admin/offers')
      .then((res) => setOffers(res.offers || []))
      .catch((err) => showToast(err.message, 'error'));
    adminRequest('/admin/products')
      .then(res => setProducts(res.products.filter(p => p.categorySlug !== 'services' && p.type !== 'service')))
      .catch(err => showToast(err.message, 'error'));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.discountValue > 0 && !form.productIds.length && form.to.startsWith('/shop')) {
      showToast('Select the discounted products, or set the discount to zero for a banner only.', 'error');
      return;
    }
    try {
      const res = await adminRequest(form.id ? '/admin/offers/' + form.id : '/admin/offers', {
        method: form.id ? 'PATCH' : 'POST',
        body: JSON.stringify(form),
      });
      setOffers(prev => form.id ? prev.map(o => o.id === form.id ? res.offer : o) : [res.offer, ...prev]);
      setForm(emptyForm);
      showToast(`Saved "${res.offer.title}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleActive = async (offer) => {
    try {
      const res = await adminRequest(`/admin/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !offer.isActive }),
      });
      setOffers((prev) => prev.map((o) => (o.id === offer.id ? res.offer : o)));
      if (form.id === offer.id) setForm(prev => ({ ...prev, isActive: res.offer.isActive }));
      showToast(`Offer ${res.offer.isActive ? 'enabled' : 'disabled'}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (offer) => {
    try {
      await adminRequest(`/admin/offers/${offer.id}`, { method: 'DELETE' });
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      if (form.id === offer.id) setForm(emptyForm);
      showToast(`Removed offer "${offer.title}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Offer Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Select products to discount in Shop → Offers. Banner links alone do not change prices.
          Overlapping discounts use the lowest valid price, without stacking.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-sm"
      >
        <h2 className="font-bold text-base text-navy-950">{form.id ? 'Edit Offer' : 'Create New Offer'}</h2>
        <fieldset>
          <legend className="font-semibold">Discounted products</legend>
          <div className="grid max-h-44 overflow-y-auto gap-2 py-2 sm:grid-cols-2">
            {products.map(p => (
              <label key={p.id} className="flex items-center gap-2">
                <input type="checkbox" checked={form.productIds.includes(p.id)}
                  onChange={e => setForm({ ...form, productIds: e.target.checked
                    ? [...form.productIds, p.id] : form.productIds.filter(id => id !== p.id) })} />
                {p.name} · ₹{p.price}
              </label>
            ))}
          </div>
        </fieldset>
        <label><input type="checkbox" checked={form.isActive}
          onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Enable offer</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Offer title (e.g. 20% Off Crochet Bags)"
            className="sm:col-span-2 px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={form.badge}
            onChange={(e) => setForm({ ...form, badge: e.target.value })}
            placeholder="Badge label"
            className="px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            placeholder="Short subtitle"
            className="sm:col-span-2 px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <select
            value={form.to}
            onChange={(e) => setForm({ ...form, to: e.target.value })}
            className="px-3.5 py-2 border border-slate-200 rounded-xl bg-white"
          >
            <option value="/shop">Link: All Products</option>
            <option value="/shop/offers">Link: Offers</option>
            <option value="/custom-order">Link: Custom Order</option>
            <option value="/shop/home-decor">Link: Home Décor</option>
            <option value="/shop/accessories">Link: Accessories</option>
            <option value="/shop/others">Link: Others</option>
            <option value="/services">Link: Services</option>
          </select>
          <div className="flex gap-2">
            <select
              value={form.discountType}
              onChange={(e) => setForm({ ...form, discountType: e.target.value })}
              className="px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
            >
              <option value="percent">% Off</option>
              <option value="fixed">₹ Flat</option>
            </select>
            <input
              type="number"
              aria-label="Discount value"
              step="0.01"
              required
              min={form.productIds.length ? 0.01 : 0}
              max={form.discountType === 'percent' ? 100 : undefined}
              value={form.discountValue}
              onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <input
            type="date"
            aria-label="Start date (IST)"
            required={form.productIds.length > 0}
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            className="px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="date"
            aria-label="End date (IST)"
            required={form.productIds.length > 0}
            min={form.startDate}
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            className="px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold"
        >
          <Plus className="h-4 w-4" /> {form.id ? 'Save Offer' : 'Publish Offer'}
        </button>
        {form.id && <button type="button" className="ml-4 underline" onClick={() => setForm(emptyForm)}>Cancel</button>}
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {offers.map((offer) => (
          <div
            key={offer.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start justify-between gap-4"
          >
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-navy-50 text-navy-800 text-[11px] font-semibold">
                {offer.badge}
              </span>
              <h3 className="font-bold text-base text-navy-950">{offer.title}</h3>
              <p className="text-xs font-medium">
                {!offer.isActive ? 'Disabled' : offer.startDate > today ? 'Scheduled' :
                  offer.endDate && offer.endDate < today ? 'Expired' : 'Active'} · {' '}
                {offer.productIds?.length
                  ? (offer.discountType === 'percent' ? offer.discountValue + '%' : '₹' + offer.discountValue) +
                    ' off: ' + products.filter(p => offer.productIds.includes(p.id)).map(p => p.name).join(', ')
                  : 'Banner only — no products assigned'}
              </p>
              <p className="text-xs text-slate-600">{offer.subtitle}</p>
              <p className="text-[11px] text-slate-400">
                {offer.startDate || 'Always'} &rarr; {offer.endDate || 'Ongoing'} &bull; Target:{' '}
                <code>{offer.to}</code>
              </p>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <button type="button" className="text-sm underline" onClick={() => {
                setForm({ ...emptyForm, ...offer });
                window.scrollTo({ top: 0 });
              }}>Edit offer</button>
              <button
                type="button"
                onClick={() => toggleActive(offer)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                  offer.isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {offer.isActive ? 'Enabled' : 'Disabled'}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(offer)}
                className="p-1.5 text-slate-400 hover:text-rose-600"
                title="Delete offer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
