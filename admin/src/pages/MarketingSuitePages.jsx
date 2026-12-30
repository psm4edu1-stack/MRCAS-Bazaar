import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { adminRequest } from '../services/apiClient';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useToast } from '../context/ToastContext';

export function MakersAdminPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [makers, setMakers] = useState([]);
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('CDFT');
  const [year, setYear] = useState('III B.Sc. CDFT');
  const [bio, setBio] = useState('');

  const isViscom = admin?.role === 'viscom_admin';

  useEffect(() => {
    adminRequest('/admin/makers')
      .then((res) => setMakers(res.makers || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/makers', {
        method: 'POST',
        body: JSON.stringify({ name, department, year, bio }),
      });
      setMakers((prev) => [...prev, res.maker]);
      setName('');
      setBio('');
      showToast(`Added maker "${res.maker.name}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleConsent = async (maker) => {
    try {
      const res = await adminRequest(`/admin/makers/${maker.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ consentGiven: !maker.consentGiven }),
      });
      setMakers((prev) => prev.map((m) => (m.id === maker.id ? res.maker : m)));
      showToast(`Updated consent for ${maker.name}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updatePhoto = async (maker, photoUrl) => {
    try {
      const res = await adminRequest(`/admin/makers/${maker.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ photoUrl }),
      });
      setMakers((prev) => prev.map((m) => (m.id === maker.id ? res.maker : m)));
      showToast(`Updated photograph for ${maker.name}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Maker Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          {isViscom
            ? 'VisCom can update student maker photographs.'
            : 'Manage student profiles, written consent flags, and department attribution.'}
        </p>
      </div>

      {!isViscom && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Student name"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
          >
            <option value="CDFT">CDFT</option>
            <option value="VisCom">VisCom</option>
            <option value="CS">CS</option>
            <option value="BBA DM">BBA DM</option>
          </select>
          <input
            type="text"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Class & Year"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-navy-800 text-white font-semibold"
          >
            Add Maker
          </button>
          <input
            type="text"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Short craft biography..."
            className="sm:col-span-4 px-3 py-2 border border-slate-200 rounded-xl"
          />
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {makers.map((m) => (
          <div key={m.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-base text-navy-950">{m.name}</h3>
                <p className="text-xs text-navy-800 font-medium">
                  {m.department} &bull; {m.year}
                </p>
              </div>
              {!isViscom && (
                <button
                  type="button"
                  onClick={() => toggleConsent(m)}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    m.consentGiven
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {m.consentGiven ? 'Consent Verified' : 'Hidden'}
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600">{m.bio}</p>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Photo URL (optional)
              </label>
              <input
                type="text"
                defaultValue={m.photoUrl || ''}
                placeholder="/images/hero-craft.svg"
                onBlur={(e) => {
                  if (e.target.value !== (m.photoUrl || '')) {
                    updatePhoto(m, e.target.value);
                  }
                }}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BannersAdminPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [banners, setBanners] = useState([]);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [imageUrl, setImageUrl] = useState('/images/hero-craft.svg');

  const isViscom = admin?.role === 'viscom_admin';

  useEffect(() => {
    adminRequest('/admin/banners')
      .then((res) => setBanners(res.banners || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/banners', {
        method: 'POST',
        body: JSON.stringify({ title, subtitle, imageUrl }),
      });
      setBanners((prev) => [res.banner, ...prev]);
      setTitle('');
      setSubtitle('');
      showToast('Banner created');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateImage = async (banner, nextUrl) => {
    try {
      const res = await adminRequest(`/admin/banners/${banner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: nextUrl }),
      });
      setBanners((prev) => prev.map((b) => (b.id === banner.id ? res.banner : b)));
      showToast(`Updated image for "${banner.title}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Banner &amp; Announcement Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage promotional banners and visual assets.
        </p>
      </div>

      {!isViscom && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Banner title"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle / copy"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-navy-800 text-white font-semibold"
          >
            Add Banner
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {banners.map((b) => (
          <div key={b.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <img
              src={b.imageUrl}
              alt={b.altText || b.title}
              className="w-full h-36 object-cover rounded-xl bg-slate-100 border border-slate-200"
            />
            <div>
              <span className="text-[11px] uppercase font-bold text-navy-800">{b.placement}</span>
              <h3 className="font-bold text-base text-navy-950">{b.title}</h3>
              <p className="text-xs text-slate-600">{b.subtitle}</p>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Banner Image Path
              </label>
              <input
                type="text"
                defaultValue={b.imageUrl}
                onBlur={(e) => {
                  if (e.target.value !== b.imageUrl) updateImage(b, e.target.value);
                }}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeoAdminPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);

  useEffect(() => {
    adminRequest('/admin/products')
      .then((res) => setProducts(res.products || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const saveSeo = async (prod, patch) => {
    try {
      const res = await adminRequest(`/admin/products/${prod.id}/seo`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setProducts((prev) => prev.map((p) => (p.id === prod.id ? res.product : p)));
      showToast(`SEO updated for "${prod.name}"`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">SEO &amp; Bestseller Curation</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Edit SEO titles, meta descriptions, clean URL slugs, and featured bestsellers (BBA DM).
        </p>
      </div>
      <div className="space-y-4">
        {products.map((p) => (
          <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-base text-navy-950">{p.name}</h3>
              <label className="flex items-center gap-2 text-xs font-semibold text-navy-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(p.bestseller)}
                  onChange={(e) => saveSeo(p, { bestseller: e.target.checked })}
                  className="accent-navy-800"
                />
                Featured Bestseller
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">SEO Title</label>
                <input
                  type="text"
                  defaultValue={p.seoTitle || ''}
                  onBlur={(e) => saveSeo(p, { seoTitle: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-500 mb-1">URL Slug</label>
                <input
                  type="text"
                  defaultValue={p.slug}
                  onBlur={(e) => saveSeo(p, { slug: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-500 mb-1">Meta Description</label>
                <input
                  type="text"
                  defaultValue={p.metaDescription || ''}
                  onBlur={(e) => saveSeo(p, { metaDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CouponsAdminPage() {
  const { admin } = useAdminAuth();
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState([]);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState('percent');
  const [value, setValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(300);

  const canModify = ['super_admin', 'marketing_admin'].includes(admin?.role);

  useEffect(() => {
    adminRequest('/admin/coupons')
      .then((res) => setCoupons(res.coupons || []))
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await adminRequest('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ code, discountType, value, minOrderAmount }),
      });
      setCoupons((prev) => [res.coupon, ...prev]);
      setCode('');
      showToast(`Coupon ${res.coupon.code} created`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleCoupon = async (cpn) => {
    try {
      const res = await adminRequest(`/admin/coupons/${cpn.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !cpn.isActive }),
      });
      setCoupons((prev) => prev.map((c) => (c.id === cpn.id ? res.coupon : c)));
      showToast(`Coupon ${cpn.code} ${res.coupon.isActive ? 'activated' : 'paused'}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-950">Coupon Management</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          {canModify
            ? 'Create and toggle discount codes used at Customer Checkout.'
            : 'Read-only coupon usage statistics for Accounts reconciliation.'}
        </p>
      </div>

      {canModify && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 text-sm"
        >
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. FEST20)"
            className="px-3 py-2 border border-slate-200 rounded-xl uppercase font-mono"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl bg-white"
          >
            <option value="percent">% Discount</option>
            <option value="fixed">₹ Flat Off</option>
          </select>
          <input
            type="number"
            min="1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Value"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <input
            type="number"
            min="0"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            placeholder="Min Order ₹"
            className="px-3 py-2 border border-slate-200 rounded-xl"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-navy-800 text-white font-semibold"
          >
            Create Coupon
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Discount</th>
                <th className="px-5 py-3">Min Order</th>
                <th className="px-5 py-3">Usage</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-3.5 font-mono font-bold text-navy-950">{c.code}</td>
                  <td className="px-5 py-3.5">
                    {c.discountType === 'percent' ? `${c.value}%` : `₹${c.value}`}
                  </td>
                  <td className="px-5 py-3.5">₹{c.minOrderAmount}</td>
                  <td className="px-5 py-3.5">
                    {c.usedCount} / {c.maxUses}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {canModify ? (
                      <button
                        type="button"
                        onClick={() => toggleCoupon(c)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                          c.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold">
                        {c.isActive ? 'Active' : 'Paused'}
                      </span>
                    )}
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

export function ReviewsAdminPage(){
  const [list,setList]=useState([]);
  const [message,setMessage]=useState('Loading…');
  const [search,setSearch]=useState(''),[product,setProduct]=useState('');
  const [rating,setRating]=useState(''),[status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(){
    try{
      const {reviews}=await adminRequest('/admin/reviews');
      setList(reviews);setMessage('');
    }catch(e){setMessage(e.message)}
  }
  useEffect(()=>{refresh()},[]);
  async function decide(row,next){
    const reason=window.prompt('Record the moderation reason. Never hide feedback solely for a low rating.');
    if(!reason?.trim())return;
    setBusy(true);
    try{
      await adminRequest('/admin/reviews/'+row.id,{method:'PATCH',
        body:JSON.stringify({reason,status:next,version:row.version})});
      await refresh();
    }catch(e){setMessage(e.message)}finally{setBusy(false)}
  }
  const matches=list.filter(r=>(!rating||String(r.rating)===rating)&&(!status||r.status===status)
    &&(!product||product===r.product)&&[r.body,r.name,r.reviewer].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Review Moderation</h1>
    <p>Publish honest feedback regardless of rating. Hide privacy violations or abuse and record the reason.</p>
    <div className="flex flex-wrap gap-3">
      <input aria-label="Search reviews" placeholder="Product, reviewer or text" value={search} onChange={e=>setSearch(e.target.value)}/>
      <select aria-label="Product" value={product} onChange={e=>setProduct(e.target.value)}>
        <option value="">All products</option>
        {[...new Map(list.map(r=>[r.product,r.name]))].map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>
      <select aria-label="Rating" value={rating} onChange={e=>setRating(e.target.value)}>
        <option value="">All ratings</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
      </select>
      <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="">All statuses</option>{['pending','published','hidden'].map(s=><option key={s}>{s}</option>)}
      </select>
    </div>
    <p role="status">{message||(!matches.length?'No matching reviews.':'')}</p>
    {matches.map(r=><article key={r.id} className="p-4 bg-white rounded-lg break-words">
      <strong>{r.name} · {r.rating}/5 ★ · {r.status}</strong>
      <p>Reviewer {r.reviewer} · Verified Purchase</p><p>{r.body}</p>
      {['published','hidden'].filter(s=>s!==r.status).map(s=><button key={s} disabled={busy} className="p-3 underline"
        onClick={()=>decide(r,s)}>{s==='hidden'?'Hide':r.status==='hidden'?'Restore':'Approve and publish'}</button>)}
      <details><summary>Moderation history ({r.history.length})</summary>
        {r.history.map((h,i)=><p key={i}>{h.happened} · {h.actor} · {h.decision} · {h.reason}</p>)}
      </details>
    </article>)}
  </section>;
}
