const STYLES = {
  New: 'bg-porcelain text-charcoal border-sand',
  Confirmed: 'bg-porcelain text-charcoal border-sand',
  Packed: 'bg-amber-50 text-amber-800 border-amber-200',
  'Ready for pick-up': 'bg-porcelain text-charcoal border-sand',
  Shipped: 'bg-porcelain text-charcoal border-sand',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Quoted: 'bg-porcelain text-charcoal border-sand',
  'In Making': 'bg-porcelain text-charcoal border-sand',
  Ready: 'bg-porcelain text-charcoal border-sand',
  'Paid (Demo)': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Pending Verification (Demo)': 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Verification': 'bg-amber-50 text-amber-800 border-amber-200',
};

export default function StatusBadge({ label }) {
  const tone = STYLES[label] || 'bg-ivory text-charcoal border-sand';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${tone}`}
    >
      {label}
    </span>
  );
}
