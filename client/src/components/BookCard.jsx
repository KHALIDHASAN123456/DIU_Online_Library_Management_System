import { Link } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Cover } from './ui';

export default function BookCard({ book }) {
  const ok = book.availableCopies > 0;
  const { user } = useAuth();
  const [reserved, setReserved] = useState(false);
  const [busy, setBusy] = useState(false);
  // The button sits inside a link, so stop the click from opening the book page
  const reserve = async (e) => {
    e.preventDefault(); e.stopPropagation();
    setBusy(true);
    try { const r = await api.post('/reservations', { bookId: book._id }); toast.success(r.data.message); setReserved(true); }
    catch (err) { toast.error(errMsg(err)); if (/already reserved/i.test(errMsg(err))) setReserved(true); }
    finally { setBusy(false); }
  };
  return (
    <Link to={`/books/${book._id}`} className="card group flex flex-col p-3 transition hover:border-brand-400">
      <Cover book={book} />
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-xs font-semibold text-accent-600">{book.category?.name}</p>
        <h3 className="mt-0.5 line-clamp-2 font-sans text-base font-bold leading-snug text-slate-900 group-hover:text-brand-700">{book.title}</h3>
        <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{book.author}</p>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className={`badge ${ok ? 'badge-success' : 'badge-danger'}`}>{ok ? 'Available' : 'Unavailable'}</span>
          <span className="text-xs text-slate-500">{book.availableCopies}/{book.totalCopies} copies</span>
        </div>
        {user?.role === 'student' && !ok && (
          <button type="button" onClick={reserve} disabled={busy || reserved} className="btn-outline btn-sm mt-2 w-full">{reserved ? 'Reserved' : busy ? 'Reserving...' : 'Reserve'}</button>
        )}
      </div>
    </Link>
  );
}
