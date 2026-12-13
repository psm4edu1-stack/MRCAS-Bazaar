import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useToast } from '../context/ToastContext';
import { formatINR } from '../utils/formatters';

export function CategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');

  useEffect(() => {
    adminRequest('/admin/categories')
      .then((res) => setCategories(res.categories || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name, tagline }),
      });
      setCategories((prev) => [...prev, res.category]);
      setName('');
      setTagline('');
      showToast(`Category "${res.category.name}" created`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Category Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage top-level categories and subcategories across the storefront.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
        />
        <input
          type="text"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Short tagline"
          className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-xl"
        />
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-navy-800 text-white text-sm font-semibold"
        >
          Add Category
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-navy-950">{cat.name}</h2>
              <span className="text-xs font-mono text-slate-400">/{cat.slug}</span>
            </div>
            <p className="text-xs text-slate-600">{cat.tagline}</p>
            {cat.subcategories?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {cat.subcategories.map((sub) => (
                  <span
                    key={sub}
                    className="px-2.5 py-0.5 rounded-full bg-navy-50 text-navy-800 text-[11px] font-medium"
                  >
                    {sub}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function VariantsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    adminRequest('/admin/products')
      .then((res) => setProducts(res.products || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const updateVariants = async (prod, sizesStr, coloursStr) => {
    try {
      const res = await adminRequest(`/admin/products/${prod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sizes: sizesStr.split(',').map((s) => s.trim()).filter(Boolean),
          colours: coloursStr.split(',').map((c) => c.trim()).filter(Boolean),
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? res.product : p)));
      showToast(`Updated variants for "${prod.name}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Product Variants</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Edit available sizes, bangle gauges, and colour variants per product.
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Sizes / Options</th>
                <th className="px-5 py-3">Colours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-navy-950">{p.name}</td>
                  <td className="px-5 py-3">
                    <input
                      type="text"
                      defaultValue={(p.sizes || []).join(', ')}
                      onBlur={(e) =>
                        updateVariants(p, e.target.value, (p.colours || []).join(', '))
                      }
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </td>
                  <td className="px-5 py-3">
                    <input
                      type="text"
                      defaultValue={(p.colours || []).join(', ')}
                      onBlur={(e) =>
                        updateVariants(p, (p.sizes || []).join(', '), e.target.value)
                      }
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function PricingPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    adminRequest('/admin/products')
      .then((res) => setProducts(res.products || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const savePrice = async (prod, newPrice) => {
    try {
      const res = await adminRequest(`/admin/products/${prod.id}/pricing`, {
        method: 'PATCH',
        body: JSON.stringify({ price: Number(newPrice) }),
      });
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? res.product : p)));
      showToast(`Price for "${prod.name}" updated to ${formatINR(res.product.price)}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Pricing Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Update storefront product pricing in real time (Super Admin &amp; CDFT Admin).
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Current Price</th>
                <th className="px-5 py-3">Edit Price (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-navy-950">{p.name}</td>
                  <td className="px-5 py-3 text-slate-600">{p.category}</td>
                  <td className="px-5 py-3 font-bold text-navy-950">{formatINR(p.price)}</td>
                  <td className="px-5 py-3">
                    <input
                      type="number"
                      min="0"
                      defaultValue={p.price}
                      onBlur={(e) => {
                        if (Number(e.target.value) !== Number(p.price)) {
                          savePrice(p, e.target.value);
                        }
                      }}
                      className="w-28 px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function InventoryPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    adminRequest('/admin/products')
      .then((res) => setProducts(res.products || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const adjustStock = async (prod, delta) => {
    const nextQty = Math.max(0, Number(prod.stockQty) + delta);
    try {
      const res = await adminRequest(`/admin/products/${prod.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stockQty: nextQty }),
      });
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? res.product : p)));
      showToast(`Stock for "${prod.name}" updated to ${nextQty}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Inventory Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Monitor low-stock alerts and adjust ready-stock counts. Zero stock renders &ldquo;Made
          to order&rdquo; on the storefront.
        </p>
      </div>
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Fulfilment Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Stock Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => {
                const qty = Number(p.stockQty);
                return (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5 font-semibold text-navy-950">{p.name}</td>
                    <td className="px-5 py-3.5 capitalize text-slate-600">{p.type}</td>
                    <td className="px-5 py-3.5">
                      {qty === 0 ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Out of stock (Made to order)
                        </span>
                      ) : qty <= 5 ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Low stock
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          In stock
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white">
                        <button
                          type="button"
                          onClick={() => adjustStock(p, -1)}
                          className="p-1.5 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 font-bold min-w-[2.5rem] text-center">{qty}</span>
                        <button
                          type="button"
                          onClick={() => adjustStock(p, 1)}
                          className="p-1.5 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
