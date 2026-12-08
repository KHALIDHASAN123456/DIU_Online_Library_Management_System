import { useState } from 'react';
import { Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Empty, StatusBadge, Pager } from '../../components/ui';
import { fmtDate, money } from '../../utils';

export default function Overdue() {
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useApi(`/transactions?${new URLSearchParams({ status: 'overdue', page, limit: 20 })}`);
  if (loading && !data) return <Loader />;
  const list = data?.transactions || [];
  const total = data?.summary?.totalFine || 0; // across all overdue books, not only this page

  const doReturn = async (t) => {
    if (!window.confirm(`Record return of "${t.book?.title}"? Fine to collect: ${money(t.fine)}`)) return;
    try { const r = await api.post(`/transactions/${t._id}/return`); toast.success(r.data.message); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader title="Overdue management" subtitle={`${data?.total || 0} overdue book(s). Fines to collect: ${money(total)}`} />
      <div className="card overflow-x-auto">
        {!list.length ? <Empty text="No overdue books. Everything is on time." /> : (
          <table className="tbl"><thead><tr><th>Student ID</th><th>Student</th><th>Book</th><th>Issue date</th><th>Due date</th><th>Days overdue</th><th>Fine</th><th>Status</th><th></th></tr></thead>
            <tbody>{list.map((t) => (
              <tr key={t._id}><td>{t.student?.studentId}</td><td className="font-semibold">{t.student?.name}</td><td>{t.book?.title}</td><td>{fmtDate(t.issueDate)}</td><td>{fmtDate(t.dueDate)}</td>
                <td className="font-bold text-red-600">{t.overdueDays}</td><td className="font-bold text-red-600">{money(t.fine)}</td><td><StatusBadge tx={t} /></td>
                <td><button className="btn-primary btn-sm" onClick={() => doReturn(t)}><Undo2 size={14} />Return</button></td></tr>))}</tbody></table>)}
      </div>
      <Pager data={data} onPage={setPage} />
    </div>
  );
}
