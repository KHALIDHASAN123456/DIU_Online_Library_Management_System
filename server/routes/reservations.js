const router = require('express').Router();
const Reservation = require('../models/Reservation');
const Book = require('../models/Book');
const Tx = require('../models/Transaction');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { expireHolds, heldCopies, promote } = require('../utils/reservations');
const audit = require('../utils/audit');

const staff = [protect, authorize('librarian', 'admin')];

// Attaches the queue position to waiting reservations
async function withPosition(list) {
  const out = [];
  for (const r of list) {
    const o = r.toObject();
    if (r.status === 'waiting') o.position = 1 + await Reservation.countDocuments({ book: r.book._id || r.book, status: 'waiting', createdAt: { $lt: r.createdAt } });
    out.push(o);
  }
  return out;
}

// GET /api/reservations/my   (student)
router.get('/my', protect, wrap(async (req, res) => {
  const stale = await expireHolds();
  for (const id of stale) await promote(id);
  const list = await Reservation.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(50).populate('book', 'title author coverImage availableCopies');
  res.json({ reservations: await withPosition(list) });
}));

// GET /api/reservations?status=active|all   (staff) - the queue
router.get('/', staff, wrap(async (req, res) => {
  const stale = await expireHolds();
  for (const id of stale) await promote(id);
  const filter = req.query.status === 'all' ? {} : { status: { $in: ['waiting', 'ready'] } };
  const list = await Reservation.find(filter).sort({ createdAt: 1 }).limit(300).populate('student', 'name studentId').populate('book', 'title');
  res.json({ reservations: await withPosition(list) });
}));

// POST /api/reservations   { bookId }   (student) - only for books with no free copy
router.post('/', protect, authorize('student'), wrap(async (req, res) => {
  const book = await Book.findById(req.body.bookId);
  if (!book || book.status === 'Archived') throw httpError(404, 'Book not found');
  await promote(book._id);
  const fresh = await Book.findById(book._id);
  if (fresh.availableCopies - (await heldCopies(book._id)) > 0) throw httpError(400, 'This book is available now. Ask at the library desk to borrow it');
  if (await Tx.exists({ student: req.user._id, book: book._id, status: 'issued' })) throw httpError(400, 'You already have this book');
  const r = await Reservation.create({ student: req.user._id, book: book._id }).catch((e) => { if (e.code === 11000) throw httpError(400, 'You already reserved this book'); throw e; });
  await audit(req, 'reservation.create', 'Reservation', r._id, `"${book.title}"`);
  res.status(201).json({ reservation: r, message: 'Reserved. You will be notified when a copy is ready' });
}));

// DELETE /api/reservations/:id   (owner or staff) - cancels; a freed hold goes to the next student
router.delete('/:id', protect, wrap(async (req, res) => {
  const r = await Reservation.findById(req.params.id);
  if (!r) throw httpError(404, 'Reservation not found');
  if (req.user.role === 'student' && String(r.student) !== String(req.user._id)) throw httpError(403, 'You can only cancel your own reservations');
  const done = await Reservation.findOneAndUpdate({ _id: r._id, status: { $in: ['waiting', 'ready'] } }, { status: 'cancelled' });
  if (!done) throw httpError(400, 'This reservation is no longer active');
  await promote(r.book);
  await audit(req, 'reservation.cancel', 'Reservation', r._id, '');
  res.json({ message: 'Reservation cancelled' });
}));

module.exports = router;
