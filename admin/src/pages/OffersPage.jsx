import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useToast } from '../context/ToastContext';

export default function OffersPage() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState([]);
  const [form, setForm] = useState({
    badge: 'Festive Offer',
    title: '',
    subtitle: '',
    discountType: 'percent',
    discountValue: 15,
    startDate: '2026-12-08',
    endDate: '2027-01-31',
    to: '/shop',
    image: '/images/kundan-bangles.svg',
  });

  useEffect(() => {
    adminRequest('/admin/offers')
      .then((res) => setOffers(res.offers || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/offers', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setOffers((prev) => [res.offer, ...prev]);
      setForm({ ...form, title: '', subtitle: '' });
      showToast(`Offer "${res.offer.title}" published to Storefront homepage!`);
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
      showToast(`Offer ${res.offer.isActive ? 'enabled' : 'disabled'}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (offer) => {
    try {
      await adminRequest(`/admin/offers/${offer.id}`, { method: 'DELETE' });
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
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
          Active offers appear directly inside the Customer Homepage Offers Carousel.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 text-sm"
      >
        <h2 className="font-bold text-base text-navy-950">Create New Offer</h2>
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
              min="0"
              value={form.discountValue}
              onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl"
            />
          </div>
          <input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            className="px-3.5 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            className="px-3.5 py-2 border border-slate-200 rounded-xl"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-semibold"
        >
          <Plus className="h-4 w-4" /> Publish Offer
        </button>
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
              <p className="text-xs text-slate-600">{offer.subtitle}</p>
              <p className="text-[11px] text-slate-400">
                {offer.startDate || 'Always'} &rarr; {offer.endDate || 'Ongoing'} &bull; Target:{' '}
                <code>{offer.to}</code>
              </p>
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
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
