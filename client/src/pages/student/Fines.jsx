import { useState } from 'react';
import { useApi } from '../../api/axios';
import PayFineModal from '../../components/PayFineModal';
import { Loader, PageHeader, Empty, StatCard } from '../../components/ui';
import { Receipt, AlertTriangle } from 'lucide-react';
import { fmtDate, money } from '../../utils';

const METHOD = { cash: 'cash', bkash: 'bKash', nagad: 'Nagad', card: 'card' };
const tone = { unpaid: 'badge-danger', paid: 'badge-success', waived: 'badge-neutral' };

export default function Fines() {
  const { data, loading, reload } = useApi('/fines/my');
  const [paying, setPaying] = useState(null);
  if (loading || !data) return <Loader />;
  return (
    <div className="space-y-6">
      <PageHeader title="My fines" subtitle="Pay online with bKash, Nagad or card, or at the library desk. You cannot borrow new books while a fine is unpaid." />
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard icon={Receipt} label="Unpaid fines" value={money(data.totalUnpaid)} tone="red" />
        <StatCard icon={AlertTriangle} label="Growing on overdue books" value={money(data.accruingTotal)} tone="amber" />
      </div>
      <div className="card overflow-x-auto">
        {!data.fines.length ? <Empty text="You have no fines." /> : (
          <table className="tbl"><thead><tr><th>Book</th><th>Returned</th><th>Days late</th><th>Fine</th><th>Status</th><th>Settled</th><th></th></tr></thead>
            <tbody>{data.fines.map((f) => (
              <tr key={f._id}><td className="font-semibold">{f.book?.title}</td><td>{fmtDate(f.returnDate)}</td><td>{f.overdueDays}</td><td>{money(f.fineAmount)}</td>
                <td><span className={`badge capitalize ${tone[f.fineStatus]}`}>{f.fineStatus}</span></td><td>{f.fineStatus === 'unpaid' ? '-' : <>{fmtDate(f.finePaidAt)}{f.paymentMethod && <span className="ml-1 text-xs text-slate-500">({METHOD[f.paymentMethod]})</span>}</>}</td>
                <td>{f.fineStatus === 'unpaid' && <button className="btn-primary btn-sm" onClick={() => setPaying(f)}>Pay online</button>}</td></tr>))}</tbody></table>)}
      </div>
      {paying && <PayFineModal fine={paying} onClose={() => setPaying(null)} onPaid={() => { setPaying(null); reload(); }} />}
    </div>
  );
}
