const router = require('express').Router();
const Book = require('../models/Book');
const Tx = require('../models/Transaction');
const Reservation = require('../models/Reservation');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError, escapeRegex } = require('../utils/http');
const { promote } = require('../utils/reservations');
const audit = require('../utils/audit');
const Category = require('../models/Category');
const mongoose = require('mongoose');
const { toObjects } = require('../utils/csv');
const { removeCover } = require('../utils/uploads');

const staff = [protect, authorize('librarian', 'admin')];

// Delete an uploaded cover file once no other book points at it
const releaseCover = async (url, exceptBookId) => {
  if (url && !(await Book.exists({ coverImage: url, _id: { $ne: exceptBookId } }))) await removeCover(url);
};

// GET /api/books?q=&category=&availability=&page=&limit=   (public)
router.get('/', wrap(async (req, res) => {
  const { q, category, availability } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 100);
  const filter = { status: { $ne: 'Archived' } };
  if (q && q.trim()) {
    const rx = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ title: rx }, { author: rx }, { isbn: rx }];
  }
  if (category) filter.category = category;
  if (availability === 'available') filter.availableCopies = { $gt: 0 };
  if (availability === 'unavailable') filter.availableCopies = 0;
  const [books, total] = await Promise.all([
    Book.find(filter).populate('category', 'name').sort({ title: 1 }).skip((page - 1) * limit).limit(limit),
    Book.countDocuments(filter),
  ]);
  res.json({ books, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
}));

// GET /api/books/:id   (public)
router.get('/:id', wrap(async (req, res) => {
  const book = await Book.findById(req.params.id).populate('category', 'name');
  if (!book || book.status === 'Archived') throw httpError(404, 'Book not found');
  res.json({ book });
}));

const pick = (b) => ({
  title: b.title, author: b.author, isbn: b.isbn, category: b.category, publisher: b.publisher,
  publicationYear: b.publicationYear || undefined, description: b.description, coverImage: b.coverImage, location: b.location,
});

// POST /api/books/import   { csv, dryRun }   (librarian, admin)
// Columns: title, author, isbn, category, copies (required); publisher, year, location, description, cover (optional).
// Existing ISBNs are skipped, new category names are created. dryRun:true only checks the file.
router.post('/import', staff, wrap(async (req, res) => {
  const { headers, records } = toObjects(req.body.csv);
  const missing = ['title', 'author', 'isbn', 'category'].filter((h) => !headers.includes(h));
  if (!headers.includes('copies') && !headers.includes('totalcopies')) missing.push('copies');
  if (missing.length) throw httpError(400, `The file is missing these columns: ${missing.join(', ')}`);
  if (!records.length) throw httpError(400, 'The file has no rows');
  if (records.length > 1000) throw httpError(400, 'Import at most 1000 books at a time');

  const dry = req.body.dryRun === true;
  const cats = new Map((await Category.find().lean()).map((c) => [c.name.toLowerCase(), c._id]));
  const seen = new Set(), errors = [];
  let ok = 0;
  for (const r of records) {
    try {
      if (!r.title || !r.author || !r.isbn || !r.category) throw new Error('title, author, ISBN and category are required');
      const total = Number(r.totalcopies || r.copies);
      if (!Number.isInteger(total) || total < 1) throw new Error('copies must be a whole number, 1 or more');
      if (seen.has(r.isbn)) throw new Error('this ISBN appears twice in the file');
      seen.add(r.isbn);
      if (await Book.exists({ isbn: r.isbn })) throw new Error('a book with this ISBN already exists');
      let cat = cats.get(r.category.toLowerCase());
      if (!cat && !dry) { cat = (await Category.create({ name: r.category }))._id; cats.set(r.category.toLowerCase(), cat); }
      const year = r.publicationyear || r.year;
      const doc = { title: r.title, author: r.author, isbn: r.isbn, category: cat || new mongoose.Types.ObjectId(), publisher: r.publisher, publicationYear: year ? Number(year) : undefined,
        description: r.description, coverImage: r.coverimage || r.cover, location: r.location || undefined, totalCopies: total, availableCopies: total };
      if (dry) await new Book(doc).validate(); else await Book.create(doc);
      ok++;
    } catch (e) {
      errors.push({ row: r._line, message: e.name === 'ValidationError' ? Object.values(e.errors).map((x) => x.message).join(', ') : e.code === 11000 ? 'a book with this ISBN already exists' : e.message });
    }
  }
  if (!dry && ok) await audit(req, 'book.import', 'Book', '', `${ok} imported, ${errors.length} skipped`);
  res.json({ dryRun: dry, total: records.length, created: ok, failed: errors.length, errors: errors.slice(0, 50) });
}));

// POST /api/books   (librarian, admin)
router.post('/', staff, wrap(async (req, res) => {
  const total = Number(req.body.totalCopies);
  const data = { ...pick(req.body), totalCopies: total, availableCopies: total };
  const book = await Book.create(data);
  await audit(req, 'book.create', 'Book', book._id, book.title);
  res.status(201).json({ book });
}));

// PUT /api/books/:id   (librarian, admin)
router.put('/:id', staff, wrap(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book || book.status === 'Archived') throw httpError(404, 'Book not found');
  const oldCover = book.coverImage;
  Object.assign(book, pick(req.body));
  if (req.body.totalCopies !== undefined) {
    const newTotal = Number(req.body.totalCopies);
    const borrowed = book.totalCopies - book.availableCopies;
    if (!Number.isInteger(newTotal) || newTotal < borrowed)
      throw httpError(400, `Total copies cannot be less than the ${borrowed} copies currently borrowed`);
    book.totalCopies = newTotal;
    book.availableCopies = newTotal - borrowed; // keeps availability consistent
  }
  await book.save();
  if (oldCover !== book.coverImage) await releaseCover(oldCover, book._id); // the old uploaded file is no longer used
  await promote(book._id); // extra copies may now go to waiting students
  await audit(req, 'book.update', 'Book', book._id, book.title);
  res.json({ book });
}));

// DELETE /api/books/:id   (librarian, admin)
// Books with active loans cannot be removed. Books with history are archived to keep records.
router.delete('/:id', staff, wrap(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) throw httpError(404, 'Book not found');
  if (await Tx.exists({ book: book._id, status: 'issued' })) throw httpError(400, 'This book has copies currently issued. Return them first');
  if (await Tx.exists({ book: book._id })) {
    book.status = 'Archived';
    await book.save();
    await Reservation.updateMany({ book: book._id, status: { $in: ['waiting', 'ready'] } }, { status: 'cancelled' });
    await audit(req, 'book.archive', 'Book', book._id, book.title);
    return res.json({ message: 'Book archived (borrowing history is kept)' });
  }
  await book.deleteOne();
  await releaseCover(book.coverImage, book._id);
  await audit(req, 'book.delete', 'Book', book._id, book.title);
  res.json({ message: 'Book deleted' });
}));

module.exports = router;
