export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export const STATUS_COLORS = {
  New: 'bg-blue-50 text-blue-700 border-blue-200',
  Confirmed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Packed: 'bg-amber-50 text-amber-800 border-amber-200',
  'Ready for pick-up': 'bg-teal-50 text-teal-800 border-teal-200',
  Shipped: 'bg-sky-50 text-sky-800 border-sky-200',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Quoted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Advance Paid': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Making': 'bg-purple-50 text-purple-700 border-purple-200',
  Ready: 'bg-teal-50 text-teal-800 border-teal-200',
  'Paid (Demo)': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Pending Verification (Demo)': 'bg-amber-50 text-amber-800 border-amber-200',
  Refunded: 'bg-rose-50 text-rose-700 border-rose-200',
};
