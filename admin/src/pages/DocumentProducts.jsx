import { useEffect, useState } from 'react';
import { adminRequest } from '../services/apiClient';

export default function DocumentProducts({ products, onReview }) {
  const [entries,setEntries] = useState([]);
  const [selected,setSelected] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(() => {
    adminRequest('/admin/products/document').then(data => setEntries(data.entries))
      .catch(() => setError('Could not load the prepared Word document. Check the local review folder.'));
  }, []);
  const item = entries.find(entry => entry.number === selected);
  const existing = item && products.find(p => p.name === item.name);

  async function review() {
    if (!item || busy) return;
    setBusy(true);
    setError('');
    try {
      const photos = await Promise.all(item.photos.map(async (number,index) => {
        const response = await adminRequest('/admin/products/document/' + number, {rawResponse:true});
        const file = new File([await response.blob()], 'photo-' + number + '.jpeg', {type:'image/jpeg'});
        return { file, key:String(number), alt:item.name + ' - view ' + (index + 1) };
      }));
      onReview(item,photos);
    } catch {
      setError('Unable to read the photographs. Check your login and the local review folder.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
    <h2 className="font-semibold text-midnight">Products from MRCAS BAZAR PD</h2>
    <div className="flex flex-wrap gap-3">
      <select aria-label="Document product" value={selected} disabled={busy}
        onChange={e=>setSelected(e.target.value)}
        className="min-w-0 flex-1 border border-slate-300 rounded-lg p-2 text-sm">
        <option value="">Choose a product to review</option>
        {entries.map(entry => <option key={entry.number} value={entry.number}>
          {entry.number} · {entry.name}
        </option>)}
      </select>
      <button type="button" disabled={!item || busy} onClick={review}
        className="rounded-lg bg-midnight px-4 py-2 text-white text-sm disabled:opacity-50">
        {busy ? 'Loading photos…' : 'Review product'}
      </button>
    </div>
    <p className="text-sm text-slate-600">Review the details, choose a category and enter the price and availability. Only published products appear in the shop.</p>
    {item?.note && <p className="text-sm text-amber-900">{item.note}</p>}
    {existing && <p role="status" className="text-sm text-amber-900">This name already exists. Edit the existing product below to avoid a duplicate.</p>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </section>;
}
