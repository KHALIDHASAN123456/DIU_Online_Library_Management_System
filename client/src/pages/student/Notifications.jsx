import { CheckCheck, BookPlus, BookCheck, CalendarClock, AlertTriangle, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Empty } from '../../components/ui';

const icons = { issue: [BookPlus, 'text-brand-700 bg-brand-50'], return: [BookCheck, 'text-brand-700 bg-brand-50'], due: [CalendarClock, 'text-amber-700 bg-amber-50'], overdue: [AlertTriangle, 'text-red-600 bg-red-50'], info: [Info, 'text-sky-700 bg-sky-50'] };

export default function Notifications() {
  const { data, loading, reload } = useApi('/notifications/my');
  if (loading) return <Loader />;
  const list = data?.notifications || [];
  const run = async (fn) => { try { await fn(); reload(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <div>
      <PageHeader title="Notifications" subtitle={`${data?.unread || 0} unread`}>
        {data?.unread > 0 && <button className="btn-outline" onClick={() => run(() => api.put('/notifications/read-all'))}><CheckCheck size={16} />Mark all as read</button>}
      </PageHeader>
      <div className="card divide-y divide-slate-100">
        {!list.length ? <Empty text="You have no notifications." /> : list.map((n) => {
          const [Icon, c] = icons[n.type] || icons.info;
          return (
            <div key={n._id} className={`flex items-start gap-3 p-4 ${n.read ? '' : 'bg-accent-50/50'}`}>
              <div className={`rounded-lg p-2 ${c}`}><Icon size={18} /></div>
              <div className="min-w-0 flex-1"><p className={n.read ? 'text-slate-600' : 'font-semibold'}>{n.message}</p><p className="mt-0.5 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString('en-GB')}</p></div>
              {!n.read && <button className="btn-outline btn-sm" onClick={() => run(() => api.put(`/notifications/${n._id}/read`))}>Mark read</button>}
            </div>);
        })}
      </div>
    </div>
  );
}
