import { useState } from 'react';
import { Search } from 'lucide-react';
import { useApi } from '../../api/axios';
import { Loader, PageHeader, Empty } from '../../components/ui';

export default function AuditLog() {
  const [q, setQ] = useState(''); const [term, setTerm] = useState(''); const [action, setAction] = useState(''); const [page, setPage] = useState(1);
  const { data, loading } = useApi(`/audit?${new URLSearchParams({ q: term, action, page })}`);
  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" subtitle="A record of sign-ins, loans, fines, reservations and admin changes." />
      <div className="flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(q.trim()); }} className="flex max-w-md flex-1 gap-2">
          <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Search person or details" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn-primary">Search</button>
        </form>
        <select className="input w-44" value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }}>
          <option value="">All actions</option>{['auth', 'loan', 'fine', 'reservation', 'book', 'user', 'settings'].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.logs.length ? <Empty text="No log entries." /> : (
          <table className="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>{data.logs.map((l) => (
              <tr key={l._id}><td className="whitespace-nowrap text-xs">{new Date(l.createdAt).toLocaleString('en-GB')}</td><td>{l.actorName}</td>
                <td><span className="badge bg-slate-100 text-slate-700">{l.action}</span></td><td className="text-sm">{l.details}</td><td className="text-xs text-slate-500">{l.ip}</td></tr>))}</tbody></table>)}
      </div>
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-sm">Page {data.page} of {data.pages}</span>
          <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>)}
    </div>
  );
}
