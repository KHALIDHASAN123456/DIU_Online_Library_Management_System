import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Loader, PageHeader, Empty } from '../../components/ui';

const ALL_TYPES = [['inventory', 'Book inventory'], ['borrowed', 'Currently borrowed'], ['returned', 'Returned books'], ['overdue', 'Overdue books'], ['history', 'Student borrowing history'], ['monthly', 'Monthly statistics'], ['popular', 'Most borrowed books'], ['fines', 'Fines'], ['reservations', 'Reservations']];
// Librarians can open these three (the server enforces the same rule)
const LIBRARIAN_TYPES = ['fines', 'reservations', 'popular'];

export default function Reports() {
  const { user } = useAuth();
  const types = user.role === 'admin' ? ALL_TYPES : ALL_TYPES.filter(([k]) => LIBRARIAN_TYPES.includes(k));
  const [type, setType] = useState(types[0][0]);
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [range, setRange] = useState({ from: '', to: '' }); // the range the table was last loaded with
  const bad = from && to && from > to;

  // Apply the dates as soon as they are a valid range
  useEffect(() => { if (!bad) setRange({ from, to }); }, [from, to, bad]);

  const qs = new URLSearchParams(Object.entries(range).filter(([, v]) => v)).toString();
  const { data, loading } = useApi(`/reports/${type}${qs ? `?${qs}` : ''}`);

  const exportCsv = async () => {
    try {
      const res = await api.get(`/reports/${type}/csv${qs ? `?${qs}` : ''}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a'); a.href = url; a.download = `${type}-report${range.from || range.to ? `-${range.from || 'start'}_to_${range.to || 'today'}` : ''}.csv`; a.click(); URL.revokeObjectURL(url);
      toast.success('CSV downloaded');
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader title="Reports" subtitle={user.role === 'admin' ? 'View library reports and export them as CSV.' : 'View the fines, reservations and most borrowed reports.'}>
        <button className="btn-accent" onClick={exportCsv} disabled={loading || !data?.rows.length}><Download size={16} />Export CSV</button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {types.map(([k, l]) => <button key={k} onClick={() => setType(k)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${type === k ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-500'}`}>{l}</button>)}
      </div>

      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div><label className="label" htmlFor="rep-from">From</label><input id="rep-from" type="date" className="input w-44" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label" htmlFor="rep-to">To</label><input id="rep-to" type="date" className="input w-44" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></div>
        {(from || to) && <button className="btn-outline" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>}
        <p className="min-w-[12rem] flex-1 text-sm text-slate-500">
          {bad ? <span className="font-semibold text-red-700">The start date must be on or before the end date.</span>
            : data?.basis ? <>Dates are matched against: <b className="text-slate-700">{data.basis}</b>. Leave both empty to see everything.</> : 'Leave both dates empty to see everything.'}
        </p>
      </div>

      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data ? null : (<>
          <h2 className="p-5 pb-2 text-lg font-bold">{data.title} <span className="text-sm font-normal text-slate-500">({data.rows.length} rows)</span></h2>
          {!data.rows.length ? <Empty text="No records for this report and date range." /> : (
            <table className="tbl"><thead><tr>{data.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{data.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v === '' || v == null ? '-' : v}</td>)}</tr>)}</tbody></table>)}
        </>)}
      </div>
    </div>
  );
}
