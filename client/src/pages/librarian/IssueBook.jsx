import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, UserCheck, BookOpen, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../../api/axios';
import { PageHeader, Cover } from '../../components/ui';
import { toInput, addDays } from '../../utils';

export default function IssueBook() {
  const [sp] = useSearchParams();
  const [sid, setSid] = useState(sp.get('studentId') || '');
  const [student, setStudent] = useState(null);
  const [q, setQ] = useState('');
  const [books, setBooks] = useState(null);
  const [book, setBook] = useState(null);
  const [settings, setSettings] = useState(null);
  const [due, setDue] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/settings').then(({ data }) => { setSettings(data.settings); setDue(toInput(addDays(new Date(), data.settings.borrowDays))); });
    if (sp.get('studentId')) findStudent(sp.get('studentId'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function findStudent(id = sid) {
    try {
      const { data } = await api.get('/users', { params: { role: 'student', q: id.trim() } });
      const s = data.users.find((u) => u.studentId === id.trim());
      if (!s) { setStudent(null); return toast.error('No student found with this Student ID'); }
      setStudent(s);
    } catch (e) { toast.error(errMsg(e)); }
  }

  const searchBooks = async (e) => {
    e?.preventDefault();
    try { const { data } = await api.get('/books', { params: { q, availability: 'available', limit: 6 } }); setBooks(data.books); } catch (err) { toast.error(errMsg(err)); }
  };

  const atLimit = student && settings && student.activeLoans >= settings.maxBooks;
  const confirm = async () => {
    setBusy(true);
    try {
      await api.post('/transactions/issue', { studentId: student.studentId, bookId: book._id, dueDate: due });
      toast.success(`"${book.title}" issued to ${student.name}`);
      setBook(null); setBooks(null); setQ(''); findStudent(student.studentId);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Issue a book" subtitle="Find the student, choose an available book, then confirm." />

      <section className="card p-5">
        <h2 className="mb-3 text-lg font-bold">1. Find the student</h2>
        <form onSubmit={(e) => { e.preventDefault(); findStudent(); }} className="flex max-w-md gap-2">
          <input className="input" placeholder="Student ID, e.g. 221-35-1001" value={sid} onChange={(e) => setSid(e.target.value)} />
          <button className="btn-primary"><Search size={16} />Find</button>
        </form>
        {student && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-brand-50 p-4">
            <UserCheck className="text-brand-700" />
            <div className="flex-1"><p className="font-bold">{student.name}</p><p className="text-sm text-slate-600">{student.studentId} · {student.department} · Batch {student.batch}</p></div>
            <div className="text-sm">Books on loan: <b>{student.activeLoans}</b>{settings && <> of {settings.maxBooks}</>}</div>
            {atLimit ? <span className="badge badge-danger"><XCircle size={14} className="mr-1" />Limit reached</span> : <span className="badge badge-success"><CheckCircle2 size={14} className="mr-1" />Eligible</span>}
          </div>)}
      </section>

      {student && (
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">2. Choose a book</h2>
          <form onSubmit={searchBooks} className="flex max-w-md gap-2"><input className="input" placeholder="Search by title, author or ISBN" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-primary"><Search size={16} />Search</button></form>
          {books && (!books.length ? <p className="mt-4 text-sm text-slate-500">No available books match your search.</p> :
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {books.map((b) => (
                <button key={b._id} onClick={() => setBook(b)} className={`flex gap-3 rounded-lg border p-3 text-left transition ${book?._id === b._id ? 'border-accent-500 bg-accent-50' : 'border-slate-200 hover:border-brand-400'}`}>
                  <div className="w-12 shrink-0"><Cover book={b} /></div>
                  <div className="min-w-0"><p className="line-clamp-2 font-semibold">{b.title}</p><p className="text-sm text-slate-500">{b.author}</p><p className="text-xs text-brand-700">{b.availableCopies} available · {b.location}</p></div>
                </button>))}
            </div>)}
        </section>)}

      {student && book && (
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">3. Confirm</h2>
          <p className="flex items-center gap-2 text-sm"><BookOpen size={16} className="text-accent-600" /><b>{book.title}</b> to <b>{student.name}</b></p>
          <div className="mt-4 grid max-w-xs gap-1"><label className="label" htmlFor="due">Expected return date</label><input id="due" type="date" min={toInput(new Date())} className="input" value={due} onChange={(e) => setDue(e.target.value)} />
            <p className="text-xs text-slate-500">Default loan period: {settings?.borrowDays} days. Issue date is today.</p></div>
          <button className="btn-accent mt-5" disabled={busy || atLimit} onClick={confirm}>{busy ? 'Issuing...' : 'Confirm issue'}</button>
          {atLimit && <p className="mt-2 text-sm text-red-600">This student has reached the borrowing limit.</p>}
        </section>)}
    </div>
  );
}
