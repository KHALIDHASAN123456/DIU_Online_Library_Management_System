import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Cover, Loader } from '../../components/ui';

export default function BookDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, loading, reload } = useApi(`/books/${id}`);
  const reserve = async () => { try { const r = await api.post('/reservations', { bookId: id }); toast.success(r.data.message); reload(); } catch (e) { toast.error(errMsg(e)); } };
  if (loading) return <Loader />;
  const b = data?.book;
  if (!b) return <div className="mx-auto max-w-3xl px-4 py-16 text-center"><p className="text-lg">This book could not be found.</p><Link to="/books" className="btn-primary mt-4">Back to catalogue</Link></div>;
  const ok = b.availableCopies > 0;
  const rows = [['Author', b.author], ['ISBN', b.isbn], ['Category', b.category?.name], ['Publisher', b.publisher || '-'], ['Publication year', b.publicationYear || '-']];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link to="/books" className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={16} />Back to catalogue</Link>
      <div className="grid gap-8 md:grid-cols-3">
        <div className="mx-auto w-48 md:w-full"><Cover book={b} className="shadow-lg" /></div>
        <div className="md:col-span-2">
          <h1 className="text-3xl font-bold">{b.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className={`badge ${ok ? 'badge-success' : 'badge-danger'}`}>{ok ? 'Available' : 'Currently unavailable'}</span>
            <span className="text-sm text-slate-600">{b.availableCopies} of {b.totalCopies} copies on the shelf</span>
          </div>
          <dl className="card mt-5 divide-y divide-slate-100">
            {rows.map(([k, v]) => (<div key={k} className="flex px-4 py-2.5 text-sm"><dt className="w-40 text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>))}
            <div className="flex px-4 py-2.5 text-sm"><dt className="w-40 text-slate-500">Shelf location</dt><dd className="flex items-center gap-1 font-semibold"><MapPin size={14} className="text-accent-600" />{b.location}</dd></div>
          </dl>
          <h2 className="mt-6 text-lg font-bold">About this book</h2>
          <p className="mt-2 leading-relaxed text-slate-600">{b.description || 'No description has been added yet.'}</p>
          <p className="mt-6 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">To borrow this book, bring your student ID to the library desk. A librarian will issue it to you.</p>
          {user?.role === 'student' && !ok && <button className="btn-primary mt-4" onClick={reserve}>Reserve this book</button>}
          {user && user.role !== 'student' && <Link to={`/librarian/books/${b._id}/edit`} className="btn-outline mt-4"><Pencil size={16} />Edit this book</Link>}
        </div>
      </div>
    </div>
  );
}
