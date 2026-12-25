import { useEffect, useRef } from 'react';

export default function ManagementDialog({ title, children, action, onAction, onCancel, busy, danger = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="management-title"
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-[#C5A46D] bg-[#F7F3EA] p-6 text-[#172B49] shadow-xl backdrop:bg-black/40">
      <h2 id="management-title" className="text-xl font-bold">{title}</h2>
      <div className="my-4 space-y-3 text-sm">{children}</div>
      <div className="flex flex-wrap justify-end gap-3 text-sm font-semibold">
        <button type="button" className="px-3 py-2" disabled={busy} onClick={onCancel}>{action ? 'Cancel' : 'Close'}</button>
        {action && <button type="button" disabled={busy} onClick={onAction}
          className={`rounded-xl px-4 py-2 text-white ${danger ? 'bg-rose-700' : 'bg-[#172B49]'}`}>
          {busy ? 'Saving…' : action}
        </button>}
      </div>
    </dialog>
  );
}
