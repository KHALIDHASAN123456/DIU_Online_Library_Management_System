import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { useApi, errMsg } from '../../api/axios';
import { Loader, PageHeader, Field } from '../../components/ui';

export default function Settings() {
  const { data, loading } = useApi('/settings');
  const [f, setF] = useState({ borrowDays: 14, maxBooks: 3, finePerDay: 5, maxRenewals: 2, renewDays: 7, holdDays: 2, blockOnUnpaidFines: true });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data.settings); }, [data]);
  if (loading) return <Loader />;

  const save = async (e) => {
    e.preventDefault();
    if (!(Number(f.borrowDays) >= 1) || !(Number(f.maxBooks) >= 1) || !(Number(f.finePerDay) >= 0)) return toast.error('Check the values: days and limit must be 1 or more, fine cannot be negative');
    setBusy(true);
    try { await api.put('/settings', f); toast.success('Settings saved. New rules apply to new loans and fines.'); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl">
      <PageHeader title="System settings" subtitle="Borrowing and fine rules." />
      <form onSubmit={save} className="card space-y-5 p-6">
        <Field label="Loan period (days)"><input type="number" min="1" className="input" value={f.borrowDays} onChange={(e) => setF({ ...f, borrowDays: e.target.value })} /></Field>
        <Field label="Borrowing limit per student (books)"><input type="number" min="1" className="input" value={f.maxBooks} onChange={(e) => setF({ ...f, maxBooks: e.target.value })} /></Field>
        <Field label="Fine per overdue day (Tk)"><input type="number" min="0" step="0.5" className="input" value={f.finePerDay} onChange={(e) => setF({ ...f, finePerDay: e.target.value })} /></Field>
        <Field label="Maximum renewals per loan"><input type="number" min="0" className="input" value={f.maxRenewals} onChange={(e) => setF({ ...f, maxRenewals: e.target.value })} /></Field>
        <Field label="Days added by each renewal"><input type="number" min="1" className="input" value={f.renewDays} onChange={(e) => setF({ ...f, renewDays: e.target.value })} /></Field>
        <Field label="Days a reserved book is held for the student"><input type="number" min="1" className="input" value={f.holdDays} onChange={(e) => setF({ ...f, holdDays: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!f.blockOnUnpaidFines} onChange={(e) => setF({ ...f, blockOnUnpaidFines: e.target.checked })} />Block new loans while a student has unpaid fines</label>
        <p className="text-sm text-slate-500">The loan period applies to books issued from now on. The fine rate is used for all fines that have not been settled yet.</p>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Save settings'}</button>
      </form>
    </div>
  );
}
