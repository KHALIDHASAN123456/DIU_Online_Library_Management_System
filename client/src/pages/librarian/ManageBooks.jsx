import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Pencil, Trash2, Search, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Cover, Empty } from '../../components/ui';
import ImportCsv from '../../components/ImportCsv';

export default function ManageBooks() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const { data, loading, reload } = useApi(`/books?${new URLSearchParams({ q: term, page, limit: 10 })}`);

  const del = async (b) => {
    if (!window.confirm(`Delete "${b.title}"? Books with history are archived instead.`)) return;
    try { const r = await api.delete(`/books/${b._id}`); toast.success(r.data.message); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader title="Manage books" subtitle="Add, edit and remove catalogue records.">
        <button className="btn-outline" onClick={() => setImporting(true)}><Upload size={16} />Import CSV</button>
        <Link to="/librarian/books/new" className="btn-primary"><PlusCircle size={16} />Add book</Link>
      </PageHeader>
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(q.trim()); }} className="mb-4 flex max-w-lg gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Search title, author or ISBN" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn-primary">Search</button>
      </form>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.books.length ? <Empty text="No books found." /> : (
          <table className="tbl"><thead><tr><th className="w-16">Cover</th><th>Title</th><th>ISBN</th><th>Category</th><th>Copies</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.books.map((b) => (
              <tr key={b._id}>
                <td><div className="w-10"><Cover book={b} /></div></td>
                <td><Link to={`/books/${b._id}`} className="font-semibold hover:text-brand-700">{b.title}</Link><p className="text-xs text-slate-500">{b.author}</p></td>
                <td className="whitespace-nowrap">{b.isbn}</td><td>{b.category?.name}</td><td className="whitespace-nowrap">{b.availableCopies} / {b.totalCopies}</td>
                <td><span className={`badge ${b.availableCopies > 0 ? 'badge-success' : 'badge-danger'}`}>{b.status}</span></td>
                <td><div className="flex gap-2"><Link to={`/librarian/books/${b._id}/edit`} className="btn-outline btn-sm"><Pencil size={14} />Edit</Link><button onClick={() => del(b)} className="btn-danger btn-sm"><Trash2 size={14} />Delete</button></div></td>
              </tr>))}</tbody></table>)}
      </div>
      {data && data.pages > 1 && <div className="mt-4 flex items-center justify-center gap-3">
        <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="text-sm">Page {data.page} of {data.pages}</span>
        <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
      {importing && <ImportCsv kind="books" onClose={() => setImporting(false)} onDone={reload} />}
    </div>
  );
}
