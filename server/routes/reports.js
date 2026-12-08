const router = require('express').Router();
const Book = require('../models/Book');
const User = require('../models/User');
const Tx = require('../models/Transaction');
const Setting = require('../models/Setting');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { decorate, UNPAID, endOfDay } = require('../utils/fine');
const Reservation = require('../models/Reservation');

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

async function monthly(n) {
  const out = [], now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const s = new Date(now.getFullYear(), now.getMonth() - i, 1), e = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const [issued, returned] = await Promise.all([Tx.countDocuments({ issueDate: { $gte: s, $lt: e } }), Tx.countDocuments({ returnDate: { $gte: s, $lt: e } })]);
    out.push({ month: s.toLocaleString('en-GB', { month: 'short', year: '2-digit' }), issued, returned });
  }
  return out;
}

async function daily(n) {
  const out = [], now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), e = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    const [issued, returned] = await Promise.all([Tx.countDocuments({ issueDate: { $gte: s, $lt: e } }), Tx.countDocuments({ returnDate: { $gte: s, $lt: e } })]);
    out.push({ day: s.toLocaleString('en-GB', { day: '2-digit', month: 'short' }), issued, returned });
  }
  return out;
}

// Reports librarians may open (read-only). Everything else stays admin-only.
const LIBRARIAN_REPORTS = ['fines', 'reservations', 'popular'];

// Optional ?from=YYYY-MM-DD&to=YYYY-MM-DD. "to" includes the whole day.
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function parseRange(q) {
  const one = (v, label) => {
    if (v == null || v === '') return null;
    if (typeof v !== 'string' || !DATE_RE.test(v)) throw httpError(400, `${label} date must look like 2025-01-31`);
    const d = new Date(`${v}T00:00:00`);
    if (isNaN(d) || d.getDate() !== Number(v.slice(8))) throw httpError(400, `${label} date is not valid`); // catches 2025-02-31
    return d;
  };
  const from = one(q.from, 'Start'), toDay = one(q.to, 'End');
  if (from && toDay && from > toDay) throw httpError(400, 'The start date must be on or before the end date');
  return { from, to: toDay ? endOfDay(toDay) : null, fromText: q.from || '', toText: q.to || '' };
}
// MongoDB condition for a date field, or {} when no range was chosen
const within = (field, r) => (r.from || r.to ? { [field]: { ...(r.from && { $gte: r.from }), ...(r.to && { $lte: r.to }) } } : {});

// Months from the start of the range to its end (default: last 12 months). Counts are clipped to the range.
async function monthlyRange(r) {
  const now = new Date();
  const end = r.to || now;
  const start = r.from || new Date(end.getFullYear(), end.getMonth() - 11, 1);
  const first = new Date(start.getFullYear(), start.getMonth(), 1);
  const months = (end.getFullYear() - first.getFullYear()) * 12 + end.getMonth() - first.getMonth() + 1;
  if (months > 36) throw httpError(400, 'Choose a range of 36 months or less for the monthly report');
  const out = [];
  for (let i = 0; i < months; i++) {
    const s = new Date(Math.max(new Date(first.getFullYear(), first.getMonth() + i, 1), start)), e = new Date(Math.min(new Date(first.getFullYear(), first.getMonth() + i + 1, 1) - 1, end.getTime()));
    const [issued, returned] = await Promise.all([Tx.countDocuments({ issueDate: { $gte: s, $lte: e } }), Tx.countDocuments({ returnDate: { $gte: s, $lte: e } })]);
    out.push({ month: new Date(first.getFullYear(), first.getMonth() + i, 1).toLocaleString('en-GB', { month: 'short', year: '2-digit' }), issued, returned });
  }
  return out;
}

// GET /api/reports/stats   (dashboards)
router.get('/stats', protect, authorize('librarian', 'admin'), wrap(async (req, res) => {
  const now = new Date();
  const { finePerDay } = await Setting.get();
  const [totalBooks, copies, students, librarians, totalTx, activeTx, overdue, recent, categories, monthlyData, dailyData, unpaidAgg, paidAgg, activeReservations] = await Promise.all([
    Book.countDocuments({ status: { $ne: 'Archived' } }),
    Book.aggregate([{ $match: { status: { $ne: 'Archived' } } }, { $group: { _id: null, total: { $sum: '$totalCopies' }, available: { $sum: '$availableCopies' } } }]),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'librarian' }),
    Tx.countDocuments(),
    Tx.countDocuments({ status: 'issued' }),
    Tx.countDocuments({ status: 'issued', dueDate: { $lt: now } }),
    Tx.find().sort({ createdAt: -1 }).limit(8).populate('student', 'name studentId').populate('book', 'title'),
    Tx.aggregate([
      { $lookup: { from: 'books', localField: 'book', foreignField: '_id', as: 'b' } }, { $unwind: '$b' },
      { $group: { _id: '$b.category', count: { $sum: 1 } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'c' } }, { $unwind: '$c' },
      { $project: { _id: 0, name: '$c.name', count: 1 } }, { $sort: { count: -1 } }, { $limit: 6 },
    ]),
    monthly(6), daily(7),
    Tx.aggregate([{ $match: UNPAID }, { $group: { _id: null, total: { $sum: '$fineAmount' }, n: { $sum: 1 } } }]),
    Tx.aggregate([{ $match: { status: 'returned', fineAmount: { $gt: 0 }, fineStatus: 'paid' } }, { $group: { _id: null, total: { $sum: '$fineAmount' } } }]),
    Reservation.countDocuments({ status: { $in: ['waiting', 'ready'] } }),
  ]);
  const total = copies[0]?.total || 0, available = copies[0]?.available || 0;
  res.json({
    totalBooks, totalCopies: total, availableCopies: available, borrowedCopies: total - available,
    students, librarians, totalTransactions: totalTx, activeLoans: activeTx, overdue,
    recent: recent.map((t) => decorate(t, finePerDay)), categories, monthly: monthlyData, daily: dailyData,
    unpaidFines: unpaidAgg[0]?.total || 0, unpaidFineCount: unpaidAgg[0]?.n || 0, collectedFines: paidAgg[0]?.total || 0, activeReservations,
  });
}));

// Build a report: { title, columns, rows }
// Every report also returns `basis`: which date the From/To range is applied to.
async function buildReport(type, r) {
  const { finePerDay } = await Setting.get();
  const txCols = ['Student ID', 'Student Name', 'Book Title', 'Issue Date', 'Due Date', 'Return Date', 'Overdue Days', 'Fine (Tk)', 'Status'];
  const txRows = (list) => list.map((t) => decorate(t, finePerDay)).map((t) => [t.student?.studentId, t.student?.name, t.book?.title, fmt(t.issueDate), fmt(t.dueDate), fmt(t.returnDate), t.overdueDays, t.fine, t.status === 'returned' ? 'Returned' : t.isOverdue ? 'Overdue' : 'Issued']);
  const find = (f) => Tx.find(f).sort({ issueDate: -1 }).populate('student', 'name studentId').populate('book', 'title');

  switch (type) {
    case 'inventory': {
      const books = await Book.find({ status: { $ne: 'Archived' }, ...within('createdAt', r) }).populate('category', 'name').sort({ title: 1 });
      return { title: 'Total Book Inventory', basis: 'Date added to the catalogue', columns: ['Title', 'Author', 'ISBN', 'Category', 'Total Copies', 'Available', 'Location'],
        rows: books.map((b) => [b.title, b.author, b.isbn, b.category?.name, b.totalCopies, b.availableCopies, b.location]) };
    }
    case 'borrowed': return { title: 'Currently Borrowed Books', basis: 'Issue date', columns: txCols, rows: txRows(await find({ status: 'issued', ...within('issueDate', r) })) };
    case 'returned': return { title: 'Returned Books', basis: 'Return date', columns: txCols, rows: txRows(await find({ status: 'returned', ...within('returnDate', r) })) };
    case 'overdue': return { title: 'Overdue Books', basis: 'Due date', columns: txCols, rows: txRows(await find({ status: 'issued', $and: [{ dueDate: { $lt: new Date() } }, within('dueDate', r)] })) };
    case 'history': return { title: 'Student Borrowing History', basis: 'Issue date', columns: txCols, rows: txRows(await find(within('issueDate', r))) };
    case 'monthly': {
      const m = await monthlyRange(r);
      return { title: 'Monthly Borrowing Statistics', basis: 'Months in the range (default: last 12 months)', columns: ['Month', 'Books Issued', 'Books Returned'], rows: m.map((x) => [x.month, x.issued, x.returned]) };
    }
    case 'fines': {
      const list = await Tx.find({ status: 'returned', fineAmount: { $gt: 0 }, ...within('returnDate', r) }).sort({ returnDate: -1 }).populate('student', 'name studentId').populate('book', 'title');
      const methods = { cash: 'Cash at desk', bkash: 'bKash', nagad: 'Nagad', card: 'Card' };
      return { title: 'Fines Report', basis: 'Return date', columns: ['Student ID', 'Student Name', 'Book Title', 'Return Date', 'Overdue Days', 'Fine (Tk)', 'Status', 'Settled On', 'Method', 'Reference'],
        rows: list.map((t) => { const d = decorate(t, finePerDay); return [t.student?.studentId, t.student?.name, t.book?.title, fmt(t.returnDate), d.overdueDays, t.fineAmount, d.fineStatus.charAt(0).toUpperCase() + d.fineStatus.slice(1), d.fineStatus === 'unpaid' ? '' : fmt(t.finePaidAt), d.fineStatus === 'paid' ? (methods[t.paymentMethod] || 'Cash at desk') : '', t.paymentRef || '']; }) };
    }
    case 'reservations': {
      const list = await Reservation.find(within('createdAt', r)).sort({ createdAt: -1 }).limit(2000).populate('student', 'name studentId').populate('book', 'title');
      return { title: 'Reservations Report', basis: 'Reserved on', columns: ['Student ID', 'Student Name', 'Book Title', 'Reserved On', 'Status', 'Ready On', 'Collect Before'],
        rows: list.map((r) => [r.student?.studentId, r.student?.name, r.book?.title, fmt(r.createdAt), r.status.charAt(0).toUpperCase() + r.status.slice(1), fmt(r.readyAt), fmt(r.expiresAt)]) };
    }
    case 'popular': {
      const top = await Tx.aggregate([
        { $match: within('issueDate', r) },
        { $group: { _id: '$book', times: { $sum: 1 }, out: { $sum: { $cond: [{ $eq: ['$status', 'issued'] }, 1, 0] } }, last: { $max: '$issueDate' } } },
        { $sort: { times: -1, last: -1 } }, { $limit: 20 },
        { $lookup: { from: 'books', localField: '_id', foreignField: '_id', as: 'b' } }, { $unwind: '$b' },
        { $lookup: { from: 'categories', localField: 'b.category', foreignField: '_id', as: 'c' } },
      ]);
      return { title: 'Most Borrowed Books (Top 20)', basis: 'Issue date (loans made in the range)', columns: ['Rank', 'Title', 'Author', 'Category', 'Times Borrowed', 'Currently Out', 'Last Issued'],
        rows: top.map((x, i) => [i + 1, x.b.title, x.b.author, x.c[0]?.name, x.times, x.out, fmt(x.last)]) };
    }
    default: throw httpError(404, 'Unknown report');
  }
}

const csvEsc = (v) => { v = v == null ? '' : String(v); if (/^[=+@\t\r]/.test(v)) v = `'${v}`; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };

// Admin: every report. Librarian: only LIBRARIAN_REPORTS. Reports are read-only (GET only).
const canOpen = (req, res, next) => {
  if (req.user.role === 'admin' || (req.user.role === 'librarian' && LIBRARIAN_REPORTS.includes(req.params.type))) return next();
  res.status(403).json({ message: 'You do not have permission to do this' });
};

// GET /api/reports/:type?from=&to=        - JSON for the table
router.get('/:type', protect, canOpen, wrap(async (req, res) => {
  const r = parseRange(req.query);
  res.json({ ...(await buildReport(req.params.type, r)), range: { from: r.fromText, to: r.toText } });
}));

// GET /api/reports/:type/csv?from=&to=    - CSV download (same access rule as the table)
router.get('/:type/csv', protect, canOpen, wrap(async (req, res) => {
  const r = parseRange(req.query);
  const rep = await buildReport(req.params.type, r);
  const csv = '\uFEFF' + [rep.columns, ...rep.rows].map((row) => row.map(csvEsc).join(',')).join('\r\n');
  const suffix = r.fromText || r.toText ? `-${r.fromText || 'start'}_to_${r.toText || 'today'}` : '';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-report${suffix}.csv"`);
  res.send(csv);
}));

module.exports = router;
