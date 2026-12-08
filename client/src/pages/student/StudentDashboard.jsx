import { Link } from 'react-router-dom';
import { BookOpen, Clock, History, Bell, UserCircle, BookMarked, CheckCircle2, AlertTriangle, Library } from 'lucide-react';
import { useApi } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Loader, StatCard, StatusBadge, Empty } from '../../components/ui';
import { fmtDate, money } from '../../utils';

const links = [['/books', 'Browse Books', BookOpen], ['/student/borrowed', 'My Borrowed Books', Clock], ['/student/history', 'My History', History], ['/student/notifications', 'Notifications', Bell], ['/profile', 'My Profile', UserCircle]];

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data, loading } = useApi('/transactions/my');
  if (loading) return <Loader />;
  const tx = data?.transactions || [];
  const active = tx.filter((t) => t.status === 'issued');
  const overdue = active.filter((t) => t.isOverdue);
  const upcoming = [...active].sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 4);
  const fines = overdue.reduce((s, t) => s + t.fine, 0);

  return (
    <div className="space-y-8">
      <div className="card border-l-4 border-l-brand-600 p-5">
        <h1 className="text-2xl font-bold">Welcome back, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 text-slate-500">{user.studentId} · {user.department} · Batch {user.batch}</p>
        {overdue.length > 0 && <p className="mt-3 inline-block rounded-lg bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700">You have {overdue.length} overdue book(s). Current fine: {money(fines)}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={BookMarked} label="Total borrowed" value={tx.length} />
        <StatCard icon={Library} label="Currently borrowed" value={active.length} tone="amber" />
        <StatCard icon={CheckCircle2} label="Returned" value={tx.length - active.length} tone="green" />
        <StatCard icon={AlertTriangle} label="Overdue" value={overdue.length} tone="red" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {links.map(([to, label, Icon]) => <Link key={to} to={to} className="card flex items-center gap-3 p-4 text-sm font-semibold transition hover:border-accent-500"><Icon className="text-accent-600" size={20} />{label}</Link>)}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Upcoming due dates</h2>
          {!upcoming.length ? <Empty text="No books on loan right now." /> : <ul className="divide-y divide-slate-100">
            {upcoming.map((t) => <li key={t._id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate font-semibold">{t.book?.title}</p><p className="text-sm text-slate-500">Due {fmtDate(t.dueDate)}</p></div><StatusBadge tx={t} /></li>)}</ul>}
        </section>
        <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Recent borrowing history</h2>
          {!tx.length ? <Empty text="You have not borrowed any books yet." /> : <ul className="divide-y divide-slate-100">
            {tx.slice(0, 5).map((t) => <li key={t._id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate font-semibold">{t.book?.title}</p><p className="text-sm text-slate-500">Issued {fmtDate(t.issueDate)}</p></div><StatusBadge tx={t} /></li>)}</ul>}
        </section>
      </div>
    </div>
  );
}
