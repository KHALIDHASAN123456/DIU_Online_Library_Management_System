import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Loader2, UserPlus } from 'lucide-react';
import { useAuth, homeFor } from '../../context/AuthContext';
import { errMsg } from '../../api/axios';
import { DEPARTMENTS } from '../../utils';
import { Field, Logo } from '../../components/ui';

export default function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', studentId: '', email: '', department: '', batch: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Enter your full name';
    if (!f.studentId.trim()) e.studentId = 'Enter your Student ID';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email address';
    if (!f.department) e.department = 'Choose your department';
    if (!f.batch.trim()) e.batch = 'Enter your batch';
    if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use at least 8 characters with a letter and a number';
    if (f.password !== f.confirmPassword) e.confirmPassword = 'Passwords do not match';
    setErrors(e); return !Object.keys(e).length;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const u = await register(f);
      if (u.needsVerification) { toast.success('Account created. Check your email for the code'); return nav('/verify-email', { state: { email: u.email }, replace: true }); }
      toast.success('Account created. Welcome!'); nav(homeFor(u.role), { replace: true });
    }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const err = (k) => errors[k] && <p className="mt-1 text-xs text-red-600">{errors[k]}</p>;
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="card p-6 sm:p-8">
        <div className="mb-5"><Logo /></div>
        <h1 className="text-2xl font-bold">Create a student account</h1>
        <p className="mt-1 text-sm text-slate-500">Fill in your details to start borrowing books from the library.</p>
        <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><Field label="Full name"><input className="input" value={f.name} onChange={set('name')} />{err('name')}</Field></div>
          <Field label="Student ID"><input className="input" placeholder="e.g. 221-35-1234" value={f.studentId} onChange={set('studentId')} />{err('studentId')}</Field>
          <Field label="DIU email address"><input type="email" className="input" value={f.email} onChange={set('email')} />{err('email')}</Field>
          <Field label="Department"><select className="input" value={f.department} onChange={set('department')}><option value="">Select department</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select>{err('department')}</Field>
          <Field label="Batch"><input className="input" placeholder="e.g. 35" value={f.batch} onChange={set('batch')} />{err('batch')}</Field>
          <Field label="Password"><input type="password" className="input" value={f.password} onChange={set('password')} autoComplete="new-password" />{err('password')}</Field>
          <Field label="Confirm password"><input type="password" className="input" value={f.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />{err('confirmPassword')}</Field>
          <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}Create account</button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">Already registered? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Log in</Link></p>
      </div>
    </div>
  );
}
