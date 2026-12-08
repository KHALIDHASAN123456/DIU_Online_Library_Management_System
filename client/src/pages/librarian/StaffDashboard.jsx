import { Link } from 'react-router-dom';
import { Library, BookCheck, BookMarked, Users, AlertTriangle, PlusCircle, ArrowRightLeft, Undo2, Settings2 } from 'lucide-react';
import { useApi } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Loader, StatCard, StatusBadge, PageHeader } from '../../components/ui';
import { fmtDate } from '../../utils';

const actions = [['/librarian/books/new', 'Add Book', PlusCircle], ['/librarian/issue', 'Issue Book', ArrowRightLeft], ['/librarian/return', 'Return Book', Undo2], ['/librarian/books', 'Manage Books', Library], ['/librarian/students', 'Manage Students', Users], ['/librarian/overdue', 'Overdue Management', AlertTriangle]];

export default function StaffDashboard() {
  const { user } = useAuth();
  const { data: s, loading } = useApi('/reports/stats');
  if (loading || !s) return <Loader />;
  return (
    <div className="space-y-8">
      <PageHeader title="Librarian dashboard" subtitle={`Welcome, ${user.name}`}>
        {user.role === 'admin' && <Link to="/admin" className="btn-outline"><Settings2 size={16} />Admin dashboard</Link>}
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard icon={Library} label="Total books" value={s.totalBooks} />
        <StatCard icon={BookCheck} label="Available copies" value={s.availableCopies} tone="green" />
        <StatCard icon={BookMarked} label="Borrowed books" value={s.activeLoans} tone="amber" />
        <StatCard icon={Users} label="Students" value={s.students} tone="sky" />
        <StatCard icon={AlertTriangle} label="Overdue" value={s.overdue} tone="red" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {actions.map(([to, label, Icon]) => <Link key={to} to={to} className="card flex flex-col items-center gap-2 p-4 text-center text-sm font-semibold transition hover:border-accent-500 hover:bg-accent-50"><Icon className="text-accent-600" />{label}</Link>)}
      </div>
      <RecentTable rows={s.recent} />
    </div>
  );
}

export function RecentTable({ rows }) {
  return (
    <section className="card overflow-x-auto"><h2 className="p-5 pb-3 text-lg font-bold">Recent transactions</h2>
      <table className="tbl"><thead><tr><th>Student</th><th>Book</th><th>Issued</th><th>Due</th><th>Status</th></tr></thead>
        <tbody>{rows.map((t) => <tr key={t._id}><td><p className="font-semibold">{t.student?.name}</p><p className="text-xs text-slate-500">{t.student?.studentId}</p></td><td>{t.book?.title}</td><td>{fmtDate(t.issueDate)}</td><td>{fmtDate(t.dueDate)}</td><td><StatusBadge tx={t} /></td></tr>)}</tbody></table>
    </section>
  );
}
