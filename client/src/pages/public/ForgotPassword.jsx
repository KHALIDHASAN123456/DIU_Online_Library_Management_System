import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import api, { errMsg } from '../../api/axios';
import { Logo, Field } from '../../components/ui';

// Step 1: enter email -> a 6-digit code is emailed. Step 2: enter code + new password.
export default function ForgotPassword() {
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (e) => {
    e?.preventDefault(); setError('');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter the email address you registered with.');
    setBusy(true);
    try { await api.post('/auth/forgot-password', { email }); toast.success('If this email is registered, a code was sent'); setStep(2); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  const reset = async (e) => {
    e.preventDefault(); setError('');
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your email.');
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('Use at least 8 characters with a letter and a number.');
    if (pw !== pw2) return setError('Passwords do not match.');
    setBusy(true);
    try { await api.post('/auth/reset-password', { email, code, newPassword: pw }); toast.success('Password updated. Please log in'); nav('/login', { replace: true }); }
    catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <h1 className="text-center text-2xl font-bold">Reset your password</h1>
        {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {step === 1 ? (
          <form onSubmit={send} className="mt-6 space-y-4" noValidate>
            <p className="text-sm text-slate-600">Enter your email and we will send you a 6-digit code.</p>
            <Field label="Email"><input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
            <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Send code</button>
          </form>
        ) : (
          <form onSubmit={reset} className="mt-6 space-y-4" noValidate>
            <p className="text-sm text-slate-600">We sent a code to <b>{email}</b>. It expires in 15 minutes.</p>
            <Field label="6-digit code"><input className="input tracking-widest" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoComplete="one-time-code" /></Field>
            <Field label="New password"><input type="password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
            <Field label="Confirm new password"><input type="password" className="input" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
            <button className="btn-primary w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Update password</button>
            <button type="button" className="w-full text-sm font-semibold text-brand-700 hover:underline" onClick={send} disabled={busy}>Send a new code</button>
          </form>
        )}
        <p className="mt-4 text-center text-sm text-slate-600"><Link to="/login" className="font-semibold text-brand-700 hover:underline">Back to log in</Link></p>
      </div>
    </div>
  );
}
