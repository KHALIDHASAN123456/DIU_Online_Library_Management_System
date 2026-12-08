import { useState } from 'react';
import { Search, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, StatusBadge, Empty, Modal, Pager } from '../../components/ui';
import { fmtDate, money } from '../../utils';

export default function ReturnBook() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi(`/transactions?${new URLSearchParams({ status: 'issued', q: term, page, limit: 15 })}`);

  const [sel, setSel] = useState(null);
  const [busy, setBusy] = useState(false);
  const doReturn = async (payNow) => {
    setBusy(true);
    try { const r = await api.post(`/transactions/${sel._id}/return`, { payNow }); toast.success(r.data.message); setSel(null); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Return a book" subtitle="Search issued books by student ID, name, title or ISBN, then record the return." />
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(q.trim()); }} className="mb-4 flex max-w-lg gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Student ID, name, book title or ISBN" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn-primary">Search</button>
      </form>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.transactions.length ? <Empty text="No issued books match your search." /> : (
          <table className="tbl"><thead><tr><th>Student</th><th>Book</th><th>Issue date</th><th>Due date</th><th>Days overdue</th><th>Fine</th><th>Status</th><th></th></tr></thead>
            <tbody>{data.transactions.map((t) => (
              <tr key={t._id}>
                <td><p className="font-semibold">{t.student?.name}</p><p className="text-xs text-slate-500">{t.student?.studentId}</p></td>
                <td>{t.book?.title}</td><td>{fmtDate(t.issueDate)}</td><td>{fmtDate(t.dueDate)}</td>
                <td className={t.overdueDays ? 'font-semibold text-red-600' : ''}>{t.overdueDays}</td><td>{t.fine ? money(t.fine) : '-'}</td><td><StatusBadge tx={t} /></td>
                <td><button className="btn-primary btn-sm" onClick={() => setSel(t)}><Undo2 size={14} />Return</button></td>
              </tr>))}</tbody></table>)}
      </div>
      <Pager data={data} onPage={setPage} />
      {sel && (
        <Modal title="Record return" onClose={() => setSel(null)}>
          <p>Return of <b>"{sel.book?.title}"</b> from <b>{sel.student?.name}</b>.</p>
          {sel.fine > 0 ? (<>
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Overdue by {sel.overdueDays} day(s). Fine: <b>{money(sel.fine)}</b></p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={() => doReturn(true)}>Return and collect {money(sel.fine)} now</button>
              <button className="btn-outline" disabled={busy} onClick={() => doReturn(false)}>Return, fine unpaid</button>
            </div></>) : <button className="btn-primary mt-4" disabled={busy} onClick={() => doReturn(false)}>Confirm return</button>}
        </Modal>)}
    </div>
  );
}
