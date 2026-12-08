import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, BookOpen, History, Bell, UserCircle, Library, PlusCircle, ArrowRightLeft, Undo2, AlertTriangle, Users, Tags, BarChart3, Settings, LogOut, Menu, Globe, Clock, Receipt, Bookmark, ScrollText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from './ui';

const NAV = {
  student: [
    ['/student', 'Dashboard', LayoutDashboard, true], ['/books', 'Browse Books', BookOpen], ['/student/borrowed', 'My Borrowed Books', Clock],
    ['/student/history', 'Borrowing History', History], ['/student/reservations', 'My Reservations', Bookmark], ['/student/fines', 'My Fines', Receipt], ['/student/notifications', 'Notifications', Bell], ['/profile', 'My Profile', UserCircle],
  ],
  librarian: [
    ['/librarian', 'Dashboard', LayoutDashboard, true], ['/librarian/books', 'Manage Books', Library], ['/librarian/books/new', 'Add Book', PlusCircle],
    ['/librarian/issue', 'Issue Book', ArrowRightLeft], ['/librarian/return', 'Return Book', Undo2], ['/librarian/overdue', 'Overdue Books', AlertTriangle], ['/librarian/fines', 'Fines Desk', Receipt], ['/librarian/reservations', 'Reservations', Bookmark], ['/librarian/reports', 'Reports', BarChart3],
    ['/librarian/students', 'Manage Students', Users], ['/librarian/categories', 'Categories', Tags], ['/profile', 'My Profile', UserCircle],
  ],
  // Admin menu is grouped into sections with small headings.
  admin: [
    { heading: 'Overview', items: [['/admin', 'Dashboard', LayoutDashboard, true], ['/admin/reports', 'Reports', BarChart3]] },
    { heading: 'Library work', items: [
      ['/librarian/books', 'Manage Books', Library], ['/librarian/issue', 'Issue Book', ArrowRightLeft], ['/librarian/return', 'Return Book', Undo2],
      ['/librarian/overdue', 'Overdue Books', AlertTriangle], ['/librarian/fines', 'Fines Desk', Receipt], ['/librarian/reservations', 'Reservations', Bookmark],
    ] },
    { heading: 'Administration', items: [
      ['/admin/users', 'Manage Users', Users], ['/admin/categories', 'Categories', Tags], ['/admin/audit', 'Audit Log', ScrollText], ['/admin/settings', 'System Settings', Settings],
    ] },
    { items: [['/profile', 'My Profile', UserCircle]] },
  ],
};

export default function DashLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const menu = NAV[user.role] || [];
  // student/librarian menus are flat lists; wrap them as one section so one renderer handles both
  const sections = menu.length && !Array.isArray(menu[0]) ? menu : [{ items: menu }];
  const cls = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'}`;

  return (
    <div className="min-h-screen lg:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white p-4 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Link to="/" className="mb-6 block"><Logo /></Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" onClick={() => setOpen(false)}>
          {sections.map((sec, i) => (
            <div key={sec.heading || i} className={i > 0 ? 'mt-3' : ''}>
              {sec.heading && <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{sec.heading}</p>}
              <div className="flex flex-col gap-1">
                {sec.items.map(([to, label, Icon, end]) => <NavLink key={to + label} to={to} end={end} className={cls}><Icon size={18} />{label}</NavLink>)}
              </div>
            </div>
          ))}
          <Link to="/" className="mt-3 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-500 hover:bg-slate-50"><Globe size={18} />Public website</Link>
        </nav>
        <div className="mt-4 border-t border-slate-200 pt-4">
          <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
          <p className="mb-3 text-xs capitalize text-slate-500">{user.role}</p>
          <button onClick={() => { logout(); nav('/login'); }} className="btn-outline w-full"><LogOut size={16} />Logout</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button><Logo />
        </div>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8"><Outlet /></main>
      </div>
    </div>
  );
}
