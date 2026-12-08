const router = require('express').Router();
const Tx = require('../models/Transaction');
const Book = require('../models/Book');
const User = require('../models/User');
const Reservation = require('../models/Reservation');
const Setting = require('../models/Setting');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { pageOf, txSearch, pageInfo } = require('../utils/search');
const { endOfDay, addDays, overdueDays, decorate, UNPAID } = require('../utils/fine');
const { heldCopies, promote } = require('../utils/reservations');
const notify = require('../utils/notify');
const audit = require('../utils/audit');

const staff = [protect, authorize('librarian', 'admin')];
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const populate = (q) => q.populate('student', 'name studentId email department').populate('book', 'title author isbn coverImage');

// GET /api/transactions/my   (logged-in student sees only their own records)
router.get('/my', protect, wrap(async (req, res) => {
  const settings = await Setting.get();
  const list = await Tx.find({ student: req.user._id }).sort({ issueDate: -1 }).populate('book', 'title author isbn coverImage');
  const ids = list.filter((t) => t.status === 'issued' && t.book).map((t) => t.book._id);
  const queued = new Set((await Reservation.distinct('book', { book: { $in: ids }, status: { $in: ['waiting', 'ready'] } })).map(String));
  const now = new Date();
  res.json({ transactions: list.map((t) => {
    const d = decorate(t, settings.finePerDay);
    if (t.status === 'issued') {
      d.reservedByOthers = queued.has(String(t.book?._id));
      d.canRenew = !d.isOverdue && !d.reservedByOthers && (t.renewCount || 0) < settings.maxRenewals && t.dueDate >= now;
    }
    return d;
  }), maxRenewals: settings.maxRenewals, renewDays: settings.renewDays });
}));

// GET /api/transactions?status=issued|returned|overdue&q=&page=&limit=   (staff)
// Search and pagination run in MongoDB. Response: { transactions, total, page, pages, limit, summary? }
// summary.totalFine (overdue list only) is the fine owed across ALL overdue loans that match, not just this page.
router.get('/', staff, wrap(async (req, res) => {
  const { status } = req.query;
  const now = new Date();
  const filter = {};
  if (status === 'issued') filter.status = 'issued';
  else if (status === 'returned') filter.status = 'returned';
  else if (status === 'overdue') { filter.status = 'issued'; filter.dueDate = { $lt: now }; }
  const search = await txSearch(req.query.q, { isbn: true });
  const where = search ? { $and: [filter, search] } : filter;
  const { page, limit, skip } = pageOf(req.query);
  const { finePerDay } = await Setting.get();

  const [list, total, sums] = await Promise.all([
    populate(Tx.find(where).sort({ issueDate: -1, _id: -1 }).skip(skip).limit(limit)),
    Tx.countDocuments(where),
    status === 'overdue'
      ? Tx.aggregate([{ $match: where }, { $group: { _id: null, days: { $sum: { $ceil: { $divide: [{ $subtract: [now, '$dueDate'] }, 86400000] } } } } }])
      : [],
  ]);
  const out = { transactions: list.map((t) => decorate(t, finePerDay)), ...pageInfo(total, page, limit) };
  if (status === 'overdue') out.summary = { totalFine: (sums[0]?.days || 0) * finePerDay };
  res.json(out);
}));

// POST /api/transactions/issue   (staff)
router.post('/issue', staff, wrap(async (req, res) => {
  const { studentId, bookId, dueDate } = req.body;
  if (!studentId || !bookId) throw httpError(400, 'Student ID and book are required');

  const student = await User.findOne({ studentId: String(studentId).trim(), role: 'student' });
  if (!student) throw httpError(404, 'No student found with this ID');
  if (!student.active) throw httpError(400, 'This student account is disabled');

  const settings = await Setting.get();
  const active = await Tx.find({ student: student._id, status: 'issued' });
  if (active.length >= settings.maxBooks) throw httpError(400, `Borrowing limit reached (${settings.maxBooks} books)`);
  if (active.some((t) => String(t.book) === String(bookId))) throw httpError(400, 'This student already has this book');
  if (active.some((t) => overdueDays(t) > 0)) throw httpError(400, 'Student has overdue books. Return them before borrowing more');
  if (settings.blockOnUnpaidFines) {
    const owing = await Tx.find({ student: student._id, ...UNPAID });
    if (owing.length) throw httpError(400, `Student has unpaid fines (Tk ${owing.reduce((a, t) => a + t.fineAmount, 0)}). Collect them first`);
  }

  let due = endOfDay(addDays(new Date(), settings.borrowDays));
  if (dueDate) {
    due = endOfDay(dueDate);
    if (isNaN(due) || due < new Date()) throw httpError(400, 'Due date must be today or a future date');
  }

  // Copies held for other waiting students cannot be issued. The student's own hold (if any) is used first.
  await promote(bookId).catch(() => {});
  const heldForOthers = await heldCopies(bookId, student._id);

  // Atomic decrement: only succeeds if a free copy exists (prevents over-issuing)
  const book = await Book.findOneAndUpdate({ _id: bookId, availableCopies: { $gt: heldForOthers }, status: { $ne: 'Archived' } }, { $inc: { availableCopies: -1 } }, { new: true });
  if (!book) {
    const b = await Book.findById(bookId);
    throw httpError(b ? 400 : 404, !b ? 'Book not found' : b.availableCopies > 0 ? 'The remaining copies are on hold for students in the reservation queue' : 'No copies of this book are available');
  }
  let tx;
  try {
    tx = await Tx.create({ student: student._id, book: book._id, dueDate: due, issuedBy: req.user._id });
  } catch (e) {
    await Book.updateOne({ _id: book._id }, { $inc: { availableCopies: 1 } }); // roll back
    await Book.syncStatus(book._id);
    throw e;
  }
  await Reservation.updateMany({ student: student._id, book: book._id, status: { $in: ['waiting', 'ready'] } }, { status: 'fulfilled' });
  await Book.syncStatus(book._id);
  await notify(student._id, 'issue', `"${book.title}" was issued to you. Due date: ${fmt(due)}.`);
  await audit(req, 'loan.issue', 'Transaction', tx._id, `"${book.title}" to ${student.studentId}`);
  res.status(201).json({ transaction: tx, message: 'Book issued successfully' });
}));

// POST /api/transactions/:id/return   (staff)  body: { payNow: true } collects the fine at the desk
router.post('/:id/return', staff, wrap(async (req, res) => {
  const tx = await Tx.findById(req.params.id).populate('book', 'title');
  if (!tx) throw httpError(404, 'Transaction not found');
  if (tx.status === 'returned') throw httpError(400, 'This book has already been returned');

  const { finePerDay } = await Setting.get();
  const now = new Date();
  const days = overdueDays({ status: 'issued', dueDate: tx.dueDate }, now);
  const fine = days * finePerDay;
  const paid = fine > 0 && req.body?.payNow === true;
  const set = { status: 'returned', returnDate: now, fineAmount: fine, fineStatus: fine > 0 ? (paid ? 'paid' : 'unpaid') : 'none', returnedBy: req.user._id };
  if (paid) { set.finePaidAt = now; set.finePaidBy = req.user._id; set.paymentMethod = 'cash'; }

  // Only updates if still "issued" - blocks duplicate returns
  const updated = await Tx.findOneAndUpdate({ _id: tx._id, status: 'issued' }, set, { new: true });
  if (!updated) throw httpError(400, 'This book has already been returned');

  await Book.updateOne({ _id: tx.book._id }, { $inc: { availableCopies: 1 } });
  await Book.syncStatus(tx.book._id);
  await promote(tx.book._id);
  await notify(tx.student, 'return', `"${tx.book.title}" was returned successfully.${fine ? ` Fine: Tk ${fine} for ${days} overdue day(s)${paid ? ' (paid)' : ' - please pay at the library desk'}.` : ''}`);
  await audit(req, 'loan.return', 'Transaction', tx._id, `"${tx.book.title}"${fine ? `, fine Tk ${fine} ${paid ? 'paid' : 'unpaid'}` : ''}`);
  res.json({ transaction: updated, fine, overdueDays: days, paid, message: fine ? `Book returned. Fine: Tk ${fine}${paid ? ' (paid)' : ' (unpaid)'}` : 'Book returned successfully' });
}));

// POST /api/transactions/:id/renew   (the borrowing student, or staff)
router.post('/:id/renew', protect, wrap(async (req, res) => {
  const tx = await Tx.findById(req.params.id).populate('book', 'title');
  if (!tx) throw httpError(404, 'Transaction not found');
  const isStaff = req.user.role !== 'student';
  if (!isStaff && String(tx.student) !== String(req.user._id)) throw httpError(403, 'You can only renew your own books');
  if (tx.status !== 'issued') throw httpError(400, 'This book has already been returned');

  const settings = await Setting.get();
  const now = new Date();
  if (tx.dueDate < now) throw httpError(400, 'Overdue books cannot be renewed. Return the book and pay any fine');
  if ((tx.renewCount || 0) >= settings.maxRenewals) throw httpError(400, `Renewal limit reached (${settings.maxRenewals})`);
  if (await Reservation.exists({ book: tx.book._id, status: { $in: ['waiting', 'ready'] } })) throw httpError(400, 'Another student has reserved this book, so it cannot be renewed');

  const due = endOfDay(addDays(tx.dueDate, settings.renewDays));
  // The conditions are repeated in the update so two quick clicks cannot renew past the limit
  const updated = await Tx.findOneAndUpdate({ _id: tx._id, status: 'issued', dueDate: tx.dueDate, renewCount: { $lt: settings.maxRenewals } }, { dueDate: due, $inc: { renewCount: 1 } }, { new: true });
  if (!updated) throw httpError(409, 'This loan was just changed. Refresh and try again');
  await notify(tx.student, 'renew', `"${tx.book.title}" was renewed. New due date: ${fmt(due)}.`);
  await audit(req, 'loan.renew', 'Transaction', tx._id, `"${tx.book.title}" new due ${fmt(due)}`);
  res.json({ transaction: updated, message: `Renewed. New due date: ${fmt(due)}` });
}));

module.exports = router;
