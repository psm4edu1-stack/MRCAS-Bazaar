import { STATUS_COLORS } from '../utils/formatters';

export default function StatusBadge({ label }) {
  const tone = STATUS_COLORS[label] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${tone}`}
    >
      {label}
    </span>
  );
}
