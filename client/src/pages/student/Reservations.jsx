import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Empty } from '../../components/ui';
import { fmtDate } from '../../utils';

const tone = { waiting: 'badge-warning', ready: 'badge-success', fulfilled: 'badge-neutral', cancelled: 'badge-neutral', expired: 'badge-danger' };

export default function Reservations() {
  const { data, loading, reload } = useApi('/reservations/my');
  if (loading) return <Loader />;
  const cancel = async (r) => {
    if (!window.confirm(`Cancel your reservation for "${r.book?.title}"?`)) return;
    try { await api.delete(`/reservations/${r._id}`); toast.success('Reservation cancelled'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const list = data?.reservations || [];
  return (
    <div>
      <PageHeader title="My reservations" subtitle="Reserve a book that is out. When it comes back you are told, and it is held for you for a few days.">
        <Link to="/books" className="btn-outline">Browse books</Link>
      </PageHeader>
      <div className="card overflow-x-auto">
        {!list.length ? <Empty text="You have no reservations." /> : (
          <table className="tbl"><thead><tr><th>Book</th><th>Reserved on</th><th>Status</th><th>Details</th><th></th></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r._id}>
                <td className="font-semibold">{r.book?.title}</td><td>{fmtDate(r.createdAt)}</td>
                <td><span className={`badge capitalize ${tone[r.status]}`}>{r.status}</span></td>
                <td className="text-sm">{r.status === 'waiting' ? `Queue position ${r.position}` : r.status === 'ready' ? `Collect at the desk before ${fmtDate(r.expiresAt)}` : '-'}</td>
                <td>{['waiting', 'ready'].includes(r.status) && <button className="btn-outline btn-sm" onClick={() => cancel(r)}>Cancel</button>}</td>
              </tr>))}</tbody></table>)}
      </div>
    </div>
  );
}
