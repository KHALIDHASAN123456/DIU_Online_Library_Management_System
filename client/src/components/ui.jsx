import { useEffect, useState } from 'react';
import { Loader2, BookOpen, X } from 'lucide-react';
import { coverSrc } from '../utils';

export const Loader = ({ text = 'Loading...' }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-brand-700">
    <Loader2 className="animate-spin" size={22} /><span className="text-sm font-medium">{text}</span>
  </div>
);

// StatCard tones are named after the colour they actually show.
// brand = theme blue (default), sky/indigo = other blues, green/amber/red = status colours.
const tones = { brand: 'bg-brand-50 text-brand-700', sky: 'bg-sky-50 text-sky-800', indigo: 'bg-indigo-50 text-indigo-700', green: 'bg-green-50 text-green-800', amber: 'bg-amber-50 text-amber-800', red: 'bg-red-50 text-red-700' };
export const StatCard = ({ icon: Icon, label, value, tone = 'brand' }) => (
  <div className="card flex items-center gap-4 p-4">
    <div className={`rounded-lg p-3 ${tones[tone]}`}><Icon size={22} /></div>
    <div><p className="text-2xl font-bold leading-none text-slate-900">{value}</p><p className="mt-1 text-sm text-slate-500">{label}</p></div>
  </div>
);

// Previous / Next buttons for lists paged by the server ({ page, pages, total } come from the API)
export const Pager = ({ data, onPage }) => !data || data.pages <= 1 ? null : (
  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
    <button className="btn-outline btn-sm" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
    <span className="text-sm">Page {data.page} of {data.pages} <span className="text-slate-500">({data.total} total)</span></span>
    <button className="btn-outline btn-sm" disabled={data.page >= data.pages} onClick={() => onPage(data.page + 1)}>Next</button>
  </div>
);

export const PageHeader = ({ title, subtitle, children }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}</div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export const Empty = ({ text = 'Nothing to show yet.' }) => (
  <div className="py-12 text-center text-slate-500"><BookOpen className="mx-auto mb-2 text-slate-300" size={34} />{text}</div>
);

export const StatusBadge = ({ tx }) =>
  tx.status === 'returned' ? <span className="badge badge-success">Returned</span>
  : tx.isOverdue ? <span className="badge badge-danger">Overdue</span>
  : <span className="badge badge-warning">Issued</span>;

const gradients = ['from-brand-800 to-brand-500', 'from-blue-900 to-blue-600', 'from-indigo-800 to-indigo-500', 'from-sky-800 to-sky-500', 'from-slate-800 to-slate-500'];

// Book cover: shows the image, or a generated cover if there is no
export function Cover({ book, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [book.coverImage]);
  if (book.coverImage && !failed)
    return <img src={coverSrc(book.coverImage)} alt={`Cover of ${book.title}`} onError={() => setFailed(true)} className={`aspect-[3/4] w-full rounded-md object-cover ${className}`} />;
  const g = gradients[[...book.title].reduce((a, c) => a + c.charCodeAt(0), 0) % gradients.length];
  return (
    <div className={`flex aspect-[3/4] w-full flex-col justify-between rounded-md bg-gradient-to-br ${g} p-3 text-white ${className}`}>
      <BookOpen size={18} className="opacity-70" />
      <p className="line-clamp-4 font-display text-sm font-bold leading-snug">{book.title}</p>
    </div>
  );
}

export function Logo({ showText = true }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex items-center gap-3">
      {failed
        ? <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-700 text-sm font-bold text-white">DIU</div>
        : <img src="/diu-logo.webp" alt="Daffodil International University logo" className="h-10 w-10 object-contain" onError={() => setFailed(true)} />}
      {showText && (
        <div className="leading-tight">
          <p className="text-base font-bold text-brand-900">DIU Library</p>
          <p className="text-xs text-slate-500">Online Library Management</p>
        </div>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-slate-100"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children }) => (<div><label className="label">{label}</label>{children}</div>);
