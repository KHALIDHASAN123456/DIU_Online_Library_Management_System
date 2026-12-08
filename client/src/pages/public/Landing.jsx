import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApi } from '../../api/axios';
import BookCard from '../../components/BookCard';
import { Loader } from '../../components/ui';

export default function Landing() {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const { data: books, loading } = useApi('/books?limit=4');
  const { data: cats } = useApi('/categories');
  const go = (e) => { e.preventDefault(); nav(`/books?q=${encodeURIComponent(q)}`); };

  return (
    <>
      <section className="border-b border-slate-200 bg-brand-50">
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-4xl font-extrabold sm:text-5xl">Find your next book</h1>
          <p className="mt-3 text-lg text-slate-600">Search the library catalogue, check availability and track your due dates.</p>
          <form onSubmit={go} className="mx-auto mt-8 flex max-w-xl gap-2">
            <div className="relative flex-1"><Search className="absolute left-3 top-3 text-slate-400" size={18} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, author or ISBN" className="input py-2.5 pl-10" aria-label="Search books" /></div>
            <button className="btn-primary px-6">Search</button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-xl font-bold">Subjects</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {cats?.categories.map((c) => (
            <Link key={c._id} to={`/books?category=${c._id}`} className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-brand-600 hover:text-brand-700">{c.name}</Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="mb-4 flex items-end justify-between"><h2 className="text-xl font-bold">Books</h2><Link to="/books" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link></div>
        {loading ? <Loader /> : <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{books?.books.map((b) => <BookCard key={b._id} book={b} />)}</div>}
      </section>
    </>
  );
}
