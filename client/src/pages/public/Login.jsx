import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2, LogIn, Library } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext';
import { errMsg } from '../../api/axios';
import { Logo } from '../../components/ui';


export default function Login({ librarianOnly = false }) {
  const { user, login, logout } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const nav = useNavigate();
  const from = useLocation().state?.from;
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!identifier.trim() || !password) return setError('Enter your email or Student ID and your password.');
    setBusy(true);
    try { 
      const u = await login(identifier, password);
      if (librarianOnly && u.role !== 'librarian') {
        logout();
        setError('This portal is for librarians only. Please use the student or administrator login.');
        setBusy(false);
        return;
      }
      toast.success(`Welcome, ${u.name}`);
      nav(from && from !== '/login' ? from : homeFor(u.role), { replace: true }); 
    }
    catch (err) {
      if (err.response?.data?.needsVerification) return nav('/verify-email', { state: { email: err.response.data.email } });
      setError(errMsg(err));
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex justify-center"><Logo /></div>
        {librarianOnly && <div className="mb-4 flex items-center justify-center gap-2 rounded-lg bg-brand-50 p-3 text-sm font-bold text-brand-800"><Library size={18} />Librarian access portal</div>}
        <h1 className="text-center text-2xl font-bold">{librarianOnly ? 'Librarian log in' : 'Log in'}</h1>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <div><label className="label" htmlFor="id">Email or Student ID</label><input id="id" className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" /></div>
          <div><div className="flex items-center justify-between"><label className="label" htmlFor="pw">Password</label><Link to="/forgot-password" className="mb-1 text-sm font-semibold text-brand-700 hover:underline">Forgot password?</Link></div><input id="pw" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></div>
          <button className="btn-primary w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={16} /> : <LogIn size={16} />}Log in</button>
        </form>
        {!librarianOnly && <p className="mt-4 text-center text-sm text-slate-600">New student? <Link to="/register" className="font-semibold text-brand-700 hover:underline">Create an account</Link></p>}
        {librarianOnly && <div className="mt-5 border-t pt-4">
          <p className="mb-2 text-center text-xs font-semibold text-slate-500">Demo librarian accounts</p>
          <div className="grid gap-2">
            <button type="button" className="btn-outline w-full justify-start text-left" onClick={() => { setIdentifier('librarian1@diu-library.test'); setPassword('Lib@1234'); }}>
              <span><b>Farhana Akter</b><br /><span className="text-xs font-normal">librarian1@diu-library.test</span></span>
            </button>
            <button type="button" className="btn-outline w-full justify-start text-left" onClick={() => { setIdentifier('librarian2@diu-library.test'); setPassword('Lib@1234'); }}>
              <span><b>Imran Hossain</b><br /><span className="text-xs font-normal">librarian2@diu-library.test</span></span>
            </button>
          </div>
        </div>}
      </div>
    </div>
  );
}
