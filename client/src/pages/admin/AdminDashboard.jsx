import { Link } from 'react-router-dom';
import { Library, Copy, BookCheck, BookMarked, Users, UserCog, AlertTriangle, Receipt, BarChart3, Settings, Tags } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { useApi } from '../../api/axios';
import { Loader, StatCard, PageHeader } from '../../components/ui';
import { RecentTable } from '../librarian/StaffDashboard';

const COLORS = ['#1e40af', '#60a5fa', '#2563eb', '#93c5fd', '#1e3a8a', '#bfdbfe'];
const Chart = ({ title, children }) => (<section className="card p-5"><h2 className="mb-3 text-base font-bold">{title}</h2><div className="h-64">{children}</div></section>);

export default function AdminDashboard() {
  const { data: s, loading } = useApi('/reports/stats');
  if (loading || !s) return <Loader />;
  const availability = [{ name: 'Available', value: s.availableCopies }, { name: 'Borrowed', value: s.borrowedCopies }];
  const shortcuts = [['/admin/users', 'Manage Users', Users], ['/librarian/books', 'Manage Books', Library], ['/admin/categories', 'Categories', Tags], ['/librarian/overdue', 'Overdue', AlertTriangle], ['/admin/reports', 'Reports', BarChart3], ['/admin/settings', 'Settings', Settings]];

  return (
    <div className="space-y-8">
      <PageHeader title="Administrator dashboard" subtitle="Library activity at a glance." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Library} label="Total books" value={s.totalBooks} />
        <StatCard icon={Copy} label="Total copies" value={s.totalCopies} />
        <StatCard icon={BookCheck} label="Available copies" value={s.availableCopies} tone="green" />
        <StatCard icon={BookMarked} label="Borrowed copies" value={s.borrowedCopies} tone="amber" />
        <StatCard icon={Users} label="Students" value={s.students} tone="sky" />
        <StatCard icon={UserCog} label="Librarians" value={s.librarians} tone="sky" />
        <StatCard icon={AlertTriangle} label="Overdue books" value={s.overdue} tone="red" />
        <StatCard icon={Receipt} label="Total transactions" value={s.totalTransactions} />
        <StatCard icon={Receipt} label="Unpaid fines" value={`Tk ${s.unpaidFines}`} tone="red" />
        <StatCard icon={Receipt} label="Fines collected" value={`Tk ${s.collectedFines}`} tone="green" />
        <StatCard icon={BookMarked} label="Active reservations" value={s.activeReservations} tone="indigo" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {shortcuts.map(([to, label, Icon]) => <Link key={to} to={to} className="card flex flex-col items-center gap-2 p-4 text-center text-sm font-semibold transition hover:border-accent-500 hover:bg-accent-50"><Icon className="text-accent-600" />{label}</Link>)}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Chart title="Monthly borrowing statistics">
          <ResponsiveContainer><BarChart data={s.monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend />
            <Bar dataKey="issued" name="Issued" fill="#1e40af" radius={[4, 4, 0, 0]} /><Bar dataKey="returned" name="Returned" fill="#60a5fa" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
        </Chart>
        <Chart title="Borrowing and returning, last 7 days">
          <ResponsiveContainer><LineChart data={s.daily}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend />
            <Line type="monotone" dataKey="issued" name="Issued" stroke="#1e40af" strokeWidth={2} /><Line type="monotone" dataKey="returned" name="Returned" stroke="#60a5fa" strokeWidth={2} /></LineChart></ResponsiveContainer>
        </Chart>
        <Chart title="Popular book categories">
          <ResponsiveContainer><BarChart data={s.categories} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="name" width={130} fontSize={11} /><Tooltip />
            <Bar dataKey="count" name="Times borrowed" fill="#2563eb" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer>
        </Chart>
        <Chart title="Book availability (copies)">
          <ResponsiveContainer><PieChart><Pie data={availability} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} label>{availability.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer>
        </Chart>
      </div>
      <RecentTable rows={s.recent} />
    </div>
  );
}
