import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Eye, Pencil, Ban, CheckCircle2, Users, Clock, Undo2, AlertTriangle, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Empty, Modal, Field, StatCard } from '../../components/ui';
import { DEPARTMENTS } from '../../utils';

const blank = { name: '', email: '', studentId: '', department: '', batch: '', password: '' };

export default function ManageStudents() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [form, setForm] = useState(null);
  const [profileId, setProfileId] = useState(null);
  const { data, loading, reload } = useApi(`/users?${new URLSearchParams({ role: 'student', q: term })}`);
  const profileUrl = profileId ? `/users/${profileId}/profile` : null;
  const profile = useApi(profileUrl || '/users?role=student&limit=0');

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.studentId?.trim()) return toast.error('Name, email and Student ID are required');
    if ((!form._id || form.password) && (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))) return toast.error('Password needs 8+ characters with a letter and a number');
    try {
      const body = { ...form }; delete body._id; delete body.activeLoans;
      if (!body.password) delete body.password;
      if (form._id) await api.put(`/users/${form._id}/student`, body);
      else await api.post('/users/student', body);
      toast.success(form._id ? 'Student updated' : 'Student registered');
      setForm(null); reload();
      if (profileId === form._id) profile.reload();
    } catch (error) { toast.error(errMsg(error)); }
  };

  const toggle = async (student) => {
    try {
      await api.put(`/users/${student._id}/student`, { active: !student.active });
      toast.success(student.active ? 'Student account disabled' : 'Student account enabled'); reload();
      if (profileId === student._id) profile.reload();
    } catch (error) { toast.error(errMsg(error)); }
  };

  const openProfile = (student) => setProfileId(student._id);
  const fmt = (value) => value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

  return (
    <div>
      <PageHeader title="Borrower records" subtitle="Register students and review their borrowing, fines and account status.">
        <button className="btn-primary" onClick={() => setForm({ ...blank })}><Plus size={16} />Add student</button>
      </PageHeader>

      <form onSubmit={(event) => { event.preventDefault(); setTerm(q.trim()); }} className="mb-4 flex max-w-xl gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-2.5 text-slate-500" size={18} /><input className="input pl-10" placeholder="Search by name, Student ID or email" value={q} onChange={(event) => setQ(event.target.value)} /></div>
        <button className="btn-primary">Search</button>
      </form>

      <div className="card overflow-x-auto">
        {loading ? <Loader /> : !data?.users.length ? <Empty text="No students found." /> : (
          <table className="tbl"><thead><tr><th>Student ID</th><th>Name</th><th>Email</th><th>Department</th><th>Batch</th><th>Books on loan</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{data.users.map((student) => (
              <tr key={student._id}>
                <td className="font-semibold">{student.studentId}</td><td>{student.name}</td><td>{student.email}</td><td>{student.department || '-'}</td><td>{student.batch || '-'}</td><td>{student.activeLoans}</td>
                <td><span className={`badge ${student.active ? 'badge-success' : 'badge-neutral'}`}>{student.active ? 'Active' : 'Disabled'}</span></td>
                <td><div className="flex flex-wrap gap-2">
                  <button className="btn-outline btn-sm" onClick={() => openProfile(student)}><Eye size={14} />Review</button>
                  <button className="btn-outline btn-sm" onClick={() => setForm({ ...student, password: '' })}><Pencil size={14} />Edit</button>
                  <button className="btn-outline btn-sm" onClick={() => toggle(student)}>{student.active ? <Ban size={14} /> : <CheckCircle2 size={14} />}{student.active ? 'Disable' : 'Enable'}</button>
                  {student.active && <Link to={`/librarian/issue?studentId=${student.studentId}`} className="btn-outline btn-sm">Issue book</Link>}
                </div></td>
              </tr>))}</tbody></table>)}
      </div>

      {form && (
        <Modal title={form._id ? 'Edit student' : 'Register student'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Full name"><input className="input" value={form.name} onChange={set('name')} /></Field></div>
            <Field label="Student ID"><input className="input" value={form.studentId || ''} onChange={set('studentId')} /></Field>
            <Field label="Batch"><input className="input" value={form.batch || ''} onChange={set('batch')} placeholder="e.g. 221" /></Field>
            <div className="sm:col-span-2"><Field label="Email"><input type="email" className="input" value={form.email} onChange={set('email')} /></Field></div>
            <div className="sm:col-span-2"><Field label="Department"><select className="input" value={form.department || ''} onChange={set('department')}><option value="">Select department</option>{[...new Set([form.department, ...DEPARTMENTS, 'Library'])].filter(Boolean).map((department) => <option key={department}>{department}</option>)}</select></Field></div>
            <div className="sm:col-span-2"><Field label={form._id ? 'New password (leave empty to keep)' : 'Password'}><input type="password" className="input" value={form.password} onChange={set('password')} autoComplete="new-password" /></Field></div>
            <button className="btn-primary sm:col-span-2">{form._id ? 'Save changes' : 'Register student'}</button>
          </form>
        </Modal>
      )}

      {profileId && (
        <Modal title="Student borrowing profile" onClose={() => setProfileId(null)}>
          {profile.loading ? <Loader /> : !profile.data ? <Empty text="Student record unavailable." /> : (() => {
            const record = profile.data;
            return <div>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3"><div><p className="text-lg font-bold text-slate-900">{record.student.name}</p><p className="text-sm text-slate-500">{record.student.studentId} · {record.student.email}</p><p className="mt-1 text-sm text-slate-500">{record.student.department || 'Department not set'} · Batch {record.student.batch || '-'}</p></div><span className={`badge ${record.student.active ? 'badge-success' : 'badge-neutral'}`}>{record.student.active ? 'Active account' : 'Disabled account'}</span></div>
              <div className="mb-5 grid grid-cols-2 gap-3"><StatCard icon={Clock} label="Currently issued" value={record.summary.activeLoans} tone="amber" /><StatCard icon={Undo2} label="Returned" value={record.summary.returnedLoans} tone="green" /><StatCard icon={AlertTriangle} label="Overdue" value={record.summary.overdueLoans} tone="red" /><StatCard icon={Receipt} label="Unpaid fines (Tk)" value={record.summary.unpaidFine} tone="red" /></div>
              <h3 className="mb-2 font-bold text-slate-900">Borrowing history</h3>
              {!record.transactions.length ? <Empty text="No borrowing records." /> : <div className="max-h-72 overflow-y-auto rounded-lg border"><table className="tbl"><thead><tr><th>Book</th><th>Issued</th><th>Due</th><th>Status</th><th>Fine</th></tr></thead><tbody>{record.transactions.map((transaction) => <tr key={transaction._id}><td><p className="font-semibold">{transaction.book?.title || 'Deleted book'}</p><p className="text-xs text-slate-500">{transaction.book?.isbn || '-'}</p></td><td>{fmt(transaction.issueDate)}</td><td>{fmt(transaction.dueDate)}</td><td><span className={`badge ${transaction.status === 'returned' ? 'badge-success' : transaction.isOverdue ? 'badge-danger' : 'badge-warning'}`}>{transaction.status === 'returned' ? 'Returned' : transaction.isOverdue ? 'Overdue' : 'Issued'}</span></td><td>{transaction.status === 'returned' ? `Tk ${transaction.fineAmount || 0}` : `Tk ${transaction.fine || 0}`}</td></tr>)}</tbody></table></div>}
              {record.reservations.length > 0 && <><h3 className="mt-5 mb-2 font-bold text-slate-900">Reservations</h3><div className="space-y-2">{record.reservations.map((reservation) => <div key={reservation._id} className="rounded-lg border p-3 text-sm"><span className="font-semibold">{reservation.book?.title}</span><span className="ml-2 text-slate-500">{reservation.status} · {fmt(reservation.reservedAt)}</span></div>)}</div></>}
            </div>;
          })()}
        </Modal>
      )}
    </div>
  );
}
