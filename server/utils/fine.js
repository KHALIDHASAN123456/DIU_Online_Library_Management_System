const DAY = 86400000;

// Due dates always end at 23:59:59 of the due day
const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Number of days late (0 if not late). Uses the return date for returned books, otherwise "now".
const overdueDays = (tx, now = new Date()) => {
  const end = tx.status === 'returned' && tx.returnDate ? new Date(tx.returnDate) : now;
  const d = Math.ceil((end - new Date(tx.dueDate)) / DAY);
  return d > 0 ? d : 0;
};

// Records made before fine tracking existed have no fineStatus: a fine with no status counts as unpaid
const fineStatusOf = (o) => (o.fineStatus && o.fineStatus !== 'none' ? o.fineStatus : o.fineAmount > 0 ? 'unpaid' : 'none');
// Database filter matching settled-late returns that still owe money
const UNPAID = { status: 'returned', fineAmount: { $gt: 0 }, fineStatus: { $nin: ['paid', 'waived'] } };

// Add calculated fields to a transaction
const decorate = (tx, rate) => {
  const o = tx.toObject ? tx.toObject() : tx;
  const days = overdueDays(o);
  return {
    ...o,
    overdueDays: days,
    isOverdue: o.status === 'issued' && days > 0,
    fine: o.status === 'returned' ? o.fineAmount : days * rate,
    fineStatus: fineStatusOf(o),
  };
};

module.exports = { endOfDay, addDays, overdueDays, decorate, fineStatusOf, UNPAID };
