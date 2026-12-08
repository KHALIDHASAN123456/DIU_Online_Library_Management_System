import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import api, { errMsg } from '../../api/axios';
import { useAuth, homeFor } from '../../context/AuthContext';
import { Logo, Field } from '../../components/ui';

// New students enter the 6-digit code that was emailed to them
export default function VerifyEmail() {
  const { user, verifyEmail } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState(useLocation().state?.email || '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(60); // the server allows a new code once a minute

  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email address.');
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your email.');
    setBusy(true);
    try { const u = await verifyEmail(email, code); toast.success('Email verified. Welcome!'); nav(homeFor(u.role), { replace: true }); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  const resend = async () => {
    try { await api.post('/auth/resend-verification', { email }); toast.success('A new code was sent if this account needs one'); setWait(60); }
    catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <h1 className="text-center text-2xl font-bold">Verify your email</h1>
        <p className="mt-2 text-center text-sm text-slate-600">Enter the 6-digit code we sent to your email. It expires in 15 minutes.</p>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          <Field label="Email"><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
          <Field label="6-digit code"><input className="input tracking-widest" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Verify and continue</button>
          <button type="button" className="w-full text-sm font-semibold text-brand-700 hover:underline disabled:text-slate-400 disabled:no-underline" onClick={resend} disabled={wait > 0 || !email}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600"><Link to="/login" className="font-semibold text-brand-700 hover:underline">Back to log in</Link></p>
      </div>
    </div>
  );
}
