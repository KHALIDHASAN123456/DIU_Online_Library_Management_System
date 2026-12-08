import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { DEPARTMENTS } from '../../utils';
import { PageHeader, Field } from '../../components/ui';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user.name, department: user.department || '', batch: user.batch || '', currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error('Name cannot be empty');
    setBusy(true);
    try {
      const body = { name: f.name, department: f.department, batch: f.batch };
      if (f.newPassword) { body.currentPassword = f.currentPassword; body.newPassword = f.newPassword; }
      const { data } = await api.put('/auth/me', body);
      if (data.token) localStorage.setItem('token', data.token); // other devices are signed out
      setUser(data.user); setF({ ...f, currentPassword: '', newPassword: '' }); toast.success('Profile updated');
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const signOutOthers = async () => {
    try { const { data } = await api.post('/auth/logout-all'); localStorage.setItem('token', data.token); toast.success(data.message); } catch (err) { toast.error(errMsg(err)); }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader title="My profile" subtitle={`Signed in as ${user.role}`} />
      <form onSubmit={save} className="card grid gap-4 p-6 sm:grid-cols-2">
        <Field label="Email"><input className="input bg-slate-100" value={user.email} disabled /></Field>
        {user.studentId && <Field label="Student ID"><input className="input bg-slate-100" value={user.studentId} disabled /></Field>}
        <div className="sm:col-span-2"><Field label="Full name"><input className="input" value={f.name} onChange={set('name')} /></Field></div>
        <Field label="Department"><select className="input" value={f.department} onChange={set('department')}><option value="">Select</option>{[...new Set([f.department, ...DEPARTMENTS, 'Library'])].filter(Boolean).map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field label="Batch"><input className="input" value={f.batch} onChange={set('batch')} /></Field>
        <div className="sm:col-span-2 border-t pt-4"><p className="mb-3 text-sm font-semibold">Change password (optional)</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password"><input type="password" className="input" value={f.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" /></Field>
            <Field label="New password (8+ characters, letter and number)"><input type="password" className="input" value={f.newPassword} onChange={set('newPassword')} autoComplete="new-password" /></Field>
          </div></div>
        <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>
      </form>
      <div className="card mt-6 p-6">
        <p className="font-semibold">Security</p>
        <p className="mb-3 mt-1 text-sm text-slate-500">Lost a device or used a shared computer? Sign out everywhere else. Changing your password does this automatically.</p>
        <button className="btn-outline" onClick={signOutOthers}>Sign out of other devices</button>
      </div>
    </div>
  );
}
