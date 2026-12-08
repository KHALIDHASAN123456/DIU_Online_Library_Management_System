import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApi } from '../../api/axios';
import BookCard from '../../components/BookCard';
import { Loader, Empty } from '../../components/ui';

export default function Browse() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const category = sp.get('category') || '';
  const availability = sp.get('availability') || '';
  const page = sp.get('page') || '1';
  const { data: cats } = useApi('/categories');
  const query = new URLSearchParams({ q: sp.get('q') || '', category, availability, page, limit: 12 }).toString();
  const { data, loading } = useApi(`/books?${query}`);

  useEffect(() => { setQ(sp.get('q') || ''); }, [sp]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="text-3xl font-bold">Browse books</h1>
      <p className="mt-1 text-slate-500">Search by title, author or ISBN. Filter by subject and availability.</p>
      <form onSubmit={(e) => { e.preventDefault(); set('q', q.trim()); }} className="mt-6 grid gap-3 md:grid-cols-12">
        <div className="relative md:col-span-6"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} />
          <input className="input pl-10" placeholder="Search books..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        <select className="input md:col-span-3" value={category} onChange={(e) => set('category', e.target.value)} aria-label="Category">
          <option value="">All categories</option>{cats?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        <select className="input md:col-span-2" value={availability} onChange={(e) => set('availability', e.target.value)} aria-label="Availability">
          <option value="">Any availability</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select>
        <button className="btn-primary md:col-span-1">Search</button>
      </form>

      {loading ? <Loader /> : !data?.books.length ? <Empty text="No books match your search. Try different words or clear the filters." /> : (<>
        <p className="mt-6 text-sm text-slate-500">{data.total} book{data.total !== 1 && 's'} found</p>
        <div className="mt-3 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{data.books.map((b) => <BookCard key={b._id} book={b} />)}</div>
        <div className="mt-8 flex items-center justify-center gap-3">
          <button className="btn-outline btn-sm" disabled={data.page <= 1} onClick={() => set('page', data.page - 1)}>Previous</button>
          <span className="text-sm text-slate-600">Page {data.page} of {data.pages}</span>
          <button className="btn-outline btn-sm" disabled={data.page >= data.pages} onClick={() => set('page', data.page + 1)}>Next</button>
        </div>
      </>)}
    </div>
  );
}
