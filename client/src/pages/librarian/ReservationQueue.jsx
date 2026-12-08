import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Empty } from '../../components/ui';
import { fmtDate } from '../../utils';

export default function ReservationQueue() {
  const { data, loading, reload } = useApi('/reservations');
  const cancel = async (r) => {
    if (!window.confirm(`Cancel ${r.student?.name}'s reservation for "${r.book?.title}"?`)) return;
    try { await api.delete(`/reservations/${r._id}`); toast.success('Reservation cancelled'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div>
      <PageHeader title="Reservation queue" subtitle="Students waiting for a book. 'Ready' means a copy is held for them: issue it from the Issue Book page." />
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.reservations.length ? <Empty text="No active reservations." /> : (
          <table className="tbl"><thead><tr><th>Student</th><th>Book</th><th>Reserved</th><th>Status</th><th></th></tr></thead>
            <tbody>{data.reservations.map((r) => (
              <tr key={r._id}>
                <td><p className="font-semibold">{r.student?.name}</p><p className="text-xs text-slate-500">{r.student?.studentId}</p></td>
                <td>{r.book?.title}</td><td>{fmtDate(r.createdAt)}</td>
                <td>{r.status === 'ready' ? <span className="badge badge-success">Ready until {fmtDate(r.expiresAt)}</span> : <span className="badge badge-warning">Waiting #{r.position}</span>}</td>
                <td><button className="btn-outline btn-sm" onClick={() => cancel(r)}>Cancel</button></td>
              </tr>))}</tbody></table>)}
      </div>
    </div>
  );
}
