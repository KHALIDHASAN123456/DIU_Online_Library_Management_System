import { useState } from 'react';
import { Loader2, Smartphone, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api/axios';
import { Modal, Field } from './ui';
import { money } from '../utils';

const METHODS = [['bkash', 'bKash'], ['nagad', 'Nagad'], ['card', 'Card']];

// Pay one fine online. The server runs the payment in sandbox mode (no real money).
export default function PayFineModal({ fine, onClose, onPaid }) {
  const [method, setMethod] = useState('bkash');
  const [f, setF] = useState({ payerNumber: '', otp: '', cardNumber: '', expiry: '', cvv: '' });
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const pay = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data: init } = await api.post('/payments/initiate', { fineId: fine._id, method });
      const body = method === 'card' ? { cardNumber: f.cardNumber, expiry: f.expiry, cvv: f.cvv } : { payerNumber: f.payerNumber, otp: f.otp };
      const { data } = await api.post(`/payments/${init.payment._id}/confirm`, body);
      toast.success(data.message); setReceipt(data);
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  if (receipt) return (
    <Modal title="Payment successful" onClose={onPaid}>
      <p className="text-slate-700">Tk {fine.fineAmount} was paid for <b>{fine.book?.title}</b>.</p>
      <p className="mt-2 text-sm text-slate-500">Reference: <span className="font-mono font-semibold text-slate-800">{receipt.trxId}</span></p>
      <div className="mt-5 flex justify-end"><button className="btn-primary" onClick={onPaid}>Done</button></div>
    </Modal>
  );

  return (
    <Modal title={`Pay ${money(fine.fineAmount)}`} onClose={onClose}>
      <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Demo mode: no real money is charged. For bKash/Nagad use any number like 01712345678 and OTP <b>123456</b>. For a card use a test number such as 4242 4242 4242 4242, any future expiry and any CVV.</p>
      <p className="text-sm text-slate-600">Fine for <b>{fine.book?.title}</b> ({fine.overdueDays} day(s) late)</p>
      <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Payment method">
        {METHODS.map(([k, l]) => <button type="button" key={k} onClick={() => setMethod(k)} aria-pressed={method === k} className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${method === k ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-brand-500'}`}>{l}</button>)}
      </div>
      <form onSubmit={pay} className="mt-4 space-y-3" noValidate>
        {method === 'card' ? (<>
          <Field label="Card number"><div className="relative"><CreditCard size={16} className="absolute left-3 top-2.5 text-slate-500" /><input className="input pl-9" inputMode="numeric" autoComplete="cc-number" value={f.cardNumber} onChange={set('cardNumber')} placeholder="4242 4242 4242 4242" /></div></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry (MM/YY)"><input className="input" autoComplete="cc-exp" value={f.expiry} onChange={set('expiry')} placeholder="12/30" /></Field>
            <Field label="Security code"><input className="input" inputMode="numeric" autoComplete="cc-csc" value={f.cvv} onChange={set('cvv')} placeholder="123" /></Field>
          </div>
        </>) : (<>
          <Field label={`${method === 'bkash' ? 'bKash' : 'Nagad'} number`}><div className="relative"><Smartphone size={16} className="absolute left-3 top-2.5 text-slate-500" /><input className="input pl-9" inputMode="numeric" value={f.payerNumber} onChange={set('payerNumber')} placeholder="01XXXXXXXXX" /></div></Field>
          <Field label="OTP"><input className="input" inputMode="numeric" maxLength={6} value={f.otp} onChange={set('otp')} placeholder="6-digit code" /></Field>
        </>)}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}Pay {money(fine.fineAmount)}</button>
        </div>
      </form>
    </Modal>
  );
}
