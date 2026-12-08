import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, StatusBadge, Empty } from '../../components/ui';
import { fmtDate, money } from '../../utils';

// mode="current": books I have now.  mode="history": everything I have ever borrowed.
export default function MyLoans({ mode }) {
  const { data, loading, reload } = useApi('/transactions/my');
  const renew = async (t) => { try { const r = await api.post(`/transactions/${t._id}/renew`); toast.success(r.data.message); reload(); } catch (e) { toast.error(errMsg(e)); } };
  if (loading) return <Loader />;
  const all = data?.transactions || [];
  const list = mode === 'current' ? all.filter((t) => t.status === 'issued') : all;
  const current = mode === 'current';

  return (
    <div>
      <PageHeader title={current ? 'My borrowed books' : 'Borrowing history'} subtitle={current ? 'Books you currently have. Return them by the due date to avoid fines.' : 'Every book you have borrowed from the library.'}>
        <Link to="/books" className="btn-outline">Browse books</Link>
      </PageHeader>
      <div className="card overflow-x-auto">
        {!list.length ? <Empty text={current ? 'You have no borrowed books right now.' : 'No borrowing history yet.'} /> : (
          <table className="tbl">
            <thead><tr><th>Book</th><th>Issue date</th><th>Due date</th>{!current && <th>Returned</th>}<th>Days overdue</th><th>Fine</th><th>Status</th>{current && <th>Renew</th>}</tr></thead>
            <tbody>{list.map((t) => (
              <tr key={t._id}>
                <td><p className="font-semibold">{t.book?.title}</p><p className="text-xs text-slate-500">{t.book?.author}</p></td>
                <td>{fmtDate(t.issueDate)}</td><td>{fmtDate(t.dueDate)}</td>{!current && <td>{fmtDate(t.returnDate)}</td>}
                <td className={t.overdueDays ? 'font-semibold text-red-600' : ''}>{t.overdueDays}</td>
                <td>{t.fine ? <span className="font-semibold text-red-600">{money(t.fine)}</span> : '-'}</td>
                <td><StatusBadge tx={t} /></td>
                {current && <td>{t.canRenew ? <button className="btn-outline btn-sm" onClick={() => renew(t)}>Renew</button> : <span className="text-xs text-slate-500">{t.isOverdue ? 'Overdue' : t.reservedByOthers ? 'Reserved by others' : 'Limit reached'}</span>}<p className="mt-1 text-xs text-slate-400">{t.renewCount || 0}/{data.maxRenewals} used</p></td>}
              </tr>))}</tbody>
          </table>)}
      </div>
    </div>
  );
}
