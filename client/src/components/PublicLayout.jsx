import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, Library } from 'lucide-react';
import { useAuth, homeFor } from '../context/AuthContext';
import { Logo } from './ui';

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const link = ({ isActive }) => `rounded-md px-3 py-2 text-sm font-semibold ${isActive ? 'text-brand-700' : 'text-slate-600 hover:text-brand-700'}`;
  const out = () => { logout(); nav('/'); };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/"><Logo /></Link>
          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={link}>Home</NavLink>
            <NavLink to="/books" className={link}>Books</NavLink>
            <NavLink to="/about" className={link}>About</NavLink>
            {user ? (<>
              <Link to={homeFor(user.role)} className="btn-primary ml-2">Dashboard</Link>
              <button onClick={out} className="btn-outline">Logout</button>
            </>) : (<>
              <Link to="/librarian/login" className="btn-outline ml-2"><Library size={16} />Librarian Portal</Link>
              <Link to="/login" className="btn-outline">Login</Link>
              <Link to="/register" className="btn-primary">Register</Link>
            </>)}
          </nav>
          <button className="rounded p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <nav className="flex flex-col gap-1 border-t px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            <NavLink to="/" end className={link}>Home</NavLink>
            <NavLink to="/books" className={link}>Books</NavLink>
            <NavLink to="/about" className={link}>About</NavLink>
            {user ? (<><Link to={homeFor(user.role)} className="btn-primary">Dashboard</Link><button onClick={out} className="btn-outline">Logout</button></>)
              : (<><Link to="/librarian/login" className="btn-outline ml-2"><Library size={16} />Librarian Portal</Link><Link to="/login" className="btn-outline">Login</Link><Link to="/register" className="btn-primary">Register</Link></>)}
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6">
          <Logo />
          <p className="text-xs text-slate-500">Independent student-built system. Not operated by Daffodil International University.</p>
        </div>
      </footer>
    </div>
  );
}
