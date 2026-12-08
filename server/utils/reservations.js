const Reservation = require('../models/Reservation');
const Book = require('../models/Book');
const Setting = require('../models/Setting');
const notify = require('./notify');
const { endOfDay, addDays } = require('./fine');

// Ready holds that were not collected in time are expired
async function expireHolds(bookId) {
  const q = { status: 'ready', expiresAt: { $lt: new Date() } };
  if (bookId) q.book = bookId;
  const stale = await Reservation.find(q).populate('book', 'title');
  const books = new Set();
  for (const r of stale) {
    const done = await Reservation.findOneAndUpdate({ _id: r._id, status: 'ready' }, { status: 'expired' });
    if (done) { books.add(String(r.book._id)); await notify(r.student, 'reservation', `Your hold on "${r.book.title}" expired because it was not collected in time.`); }
  }
  return [...books];
}

// Copies currently held for waiting students (optionally ignoring one student's own hold)
const heldCopies = (bookId, exceptStudent) => Reservation.countDocuments({ book: bookId, status: 'ready', ...(exceptStudent ? { student: { $ne: exceptStudent } } : {}) });

// Gives free copies to the next students in the queue, oldest first
async function promote(bookId) {
  const stale = await expireHolds(bookId);
  const settings = await Setting.get();
  for (;;) {
    const book = await Book.findById(bookId);
    if (!book || book.status === 'Archived') return stale;
    if (book.availableCopies - (await heldCopies(bookId)) <= 0) return stale;
    const now = new Date();
    const next = await Reservation.findOneAndUpdate({ book: bookId, status: 'waiting' },
      { status: 'ready', readyAt: now, expiresAt: endOfDay(addDays(now, settings.holdDays)) }, { sort: { createdAt: 1 }, new: true });
    if (!next) return stale;
    await notify(next.student, 'reservation', `"${book.title}" is ready for you. Collect it from the library desk before ${next.expiresAt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}.`);
  }
}

module.exports = { expireHolds, heldCopies, promote };
