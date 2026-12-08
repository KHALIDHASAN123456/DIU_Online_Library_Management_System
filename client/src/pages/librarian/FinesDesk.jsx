import { useState } from 'react';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Loader, PageHeader, Empty, StatCard, Pager } from '../../components/ui';
import { Receipt } from 'lucide-react';
import { fmtDate, money } from '../../utils';

export default function FinesDesk() {
  const { user } = useAuth();
  const [status, setStatus] = useState('unpaid');
  const [q, setQ] = useState(''); const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi(`/fines?${new URLSearchParams({ status, q: term, page, limit: 15 })}`);

  const pay = async (f) => {
    if (!window.confirm(`Record cash payment of ${money(f.fineAmount)} from ${f.student?.name}?`)) return;
    try { const r = await api.post(`/fines/${f._id}/pay`); toast.success(r.data.message); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const waive = async (f) => {
    const reason = window.prompt(`Reason for waiving ${money(f.fineAmount)} for ${f.student?.name}?`);
    if (!reason) return;
    try { await api.post(`/fines/${f._id}/waive`, { reason }); toast.success('Fine waived'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Fines desk" subtitle="Collect fines from students who returned books late." />
      <StatCard icon={Receipt} label="Unpaid in these results" value={money(data?.totalUnpaid)} tone="red" />
      <div className="flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(q.trim()); }} className="flex max-w-md flex-1 gap-2">
          <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Student ID, name or book" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn-primary">Search</button>
        </form>
        <select className="input w-40" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="all">All</option></select>
      </div>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.fines.length ? <Empty text="No fines found." /> : (
          <table className="tbl"><thead><tr><th>Student</th><th>Book</th><th>Returned</th><th>Days late</th><th>Fine</th><th>Status</th><th></th></tr></thead>
            <tbody>{data.fines.map((f) => (
              <tr key={f._id}>
                <td><p className="font-semibold">{f.student?.name}</p><p className="text-xs text-slate-500">{f.student?.studentId}</p></td>
                <td>{f.book?.title}</td><td>{fmtDate(f.returnDate)}</td><td>{f.overdueDays}</td><td className="font-semibold">{money(f.fineAmount)}</td>
                <td className="capitalize">{f.fineStatus}</td>
                <td className="space-x-2 whitespace-nowrap">{f.fineStatus === 'unpaid' && <>
                  <button className="btn-primary btn-sm" onClick={() => pay(f)}>Mark paid</button>
                  {user.role === 'admin' && <button className="btn-outline btn-sm" onClick={() => waive(f)}>Waive</button>}</>}</td>
              </tr>))}</tbody></table>)}
      </div>
      <Pager data={data} onPage={setPage} />
    </div>
  );
}
