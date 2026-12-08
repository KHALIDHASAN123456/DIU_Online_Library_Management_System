import { useState } from 'react';
import { Plus, Pencil, Trash2, Search, Ban, CheckCircle2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { Loader, PageHeader, Modal, Field, Empty } from '../../components/ui';
import { DEPARTMENTS } from '../../utils';
import ImportCsv from '../../components/ImportCsv';

const blank = { name: '', email: '', role: 'student', studentId: '', department: '', batch: '', password: '' };

export default function ManageUsers() {
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const { data, loading, reload } = useApi(`/users?${new URLSearchParams({ role, q: term })}`);
  const [f, setF] = useState(null);
  const [importing, setImporting] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.email.trim()) return toast.error('Name and email are required');
    if ((!f._id || f.password) && (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))) return toast.error('Password needs 8+ characters with a letter and a number');
    if (f.role === 'student' && !f.studentId?.trim()) return toast.error('Student ID is required for students');
    try {
      const body = { ...f }; if (!body.password) delete body.password;
      if (f._id) await api.put(`/users/${f._id}`, body); else await api.post('/users', body);
      toast.success(f._id ? 'User updated' : 'User created'); setF(null); reload();
    } catch (err) { toast.error(errMsg(err)); }
  };
  const toggle = async (u) => { try { await api.put(`/users/${u._id}`, { active: !u.active }); toast.success(u.active ? 'Account disabled' : 'Account enabled'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const del = async (u) => {
    if (!window.confirm(`Delete ${u.name}? This cannot be undone.`)) return;
    try { await api.delete(`/users/${u._id}`); toast.success('User deleted'); reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div>
      <PageHeader title="Manage users" subtitle="Students, librarians and administrators."><button className="btn-outline" onClick={() => setImporting(true)}><Upload size={16} />Import students (CSV)</button><button className="btn-primary" onClick={() => setF({ ...blank })}><Plus size={16} />Add user</button></PageHeader>
      <form onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }} className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Search name, ID or email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role"><option value="">All roles</option><option value="student">Students</option><option value="librarian">Librarians</option><option value="admin">Administrators</option></select>
        <button className="btn-primary">Search</button>
      </form>
      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.users.length ? <Empty text="No users found." /> : (
          <table className="tbl"><thead><tr><th>Name</th><th>ID</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.users.map((u) => (
              <tr key={u._id}><td className="font-semibold">{u.name}</td><td>{u.studentId || '-'}</td><td>{u.email}</td>
                <td><span className="badge bg-accent-100 capitalize text-accent-700">{u.role}</span></td><td>{u.department || '-'}</td>
                <td><span className={`badge ${u.active ? 'badge-success' : 'badge-neutral'}`}>{u.active ? 'Active' : 'Disabled'}</span></td>
                <td><div className="flex gap-2">
                  <button className="btn-outline btn-sm" onClick={() => setF({ ...u, password: '' })}><Pencil size={14} />Edit</button>
                  {u._id !== me._id && <>
                    <button className="btn-outline btn-sm" onClick={() => toggle(u)}>{u.active ? <Ban size={14} /> : <CheckCircle2 size={14} />}{u.active ? 'Disable' : 'Enable'}</button>
                    <button className="btn-danger btn-sm" onClick={() => del(u)}><Trash2 size={14} /></button></>}
                </div></td></tr>))}</tbody></table>)}
      </div>
      {f && (
        <Modal title={f._id ? 'Edit user' : 'Add user'} onClose={() => setF(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Full name"><input className="input" value={f.name} onChange={set('name')} /></Field></div>
            <div className="sm:col-span-2"><Field label="Email"><input type="email" className="input" value={f.email} onChange={set('email')} /></Field></div>
            <Field label="Role"><select className="input" value={f.role} onChange={set('role')} disabled={f._id === me._id}><option value="student">Student</option><option value="librarian">Librarian</option><option value="admin">Administrator</option></select></Field>
            {f.role === 'student' && <Field label="Student ID"><input className="input" value={f.studentId || ''} onChange={set('studentId')} /></Field>}
            <Field label="Department"><select className="input" value={f.department || ''} onChange={set('department')}><option value="">Select</option>{[...new Set([f.department, ...DEPARTMENTS, 'Library'])].filter(Boolean).map((d) => <option key={d}>{d}</option>)}</select></Field>
            <Field label="Batch"><input className="input" value={f.batch || ''} onChange={set('batch')} /></Field>
            <div className="sm:col-span-2"><Field label={f._id ? 'New password (leave empty to keep)' : 'Password'}><input type="password" className="input" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field></div>
            <button className="btn-primary sm:col-span-2">Save user</button>
          </form>
        </Modal>)}
      {importing && <ImportCsv kind="students" onClose={() => setImporting(false)} onDone={reload} />}
    </div>
  );
}
