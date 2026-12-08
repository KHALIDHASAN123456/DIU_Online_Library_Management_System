const User = require('../models/User');
const Book = require('../models/Book');
const { escapeRegex } = require('./http');

// Page numbers from the query string: ?page=2&limit=20 (limit is capped so nobody can ask for the whole table)
const pageOf = (query, defLimit = 20, maxLimit = 100) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || defLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
};

/**
 * Turns a search word into a MongoDB filter for transaction-like documents (they only hold student/book ids).
 * The matching students and books are found in the database first, then the transactions are matched by id,
 * so the search, the count and the pagination all run inside MongoDB (nothing is filtered in Node).
 * Returns null when there is nothing to search for.
 */
async function txSearch(q, { isbn = false } = {}) {
  if (typeof q !== 'string' || !q.trim()) return null;
  const rx = new RegExp(escapeRegex(q.trim().slice(0, 100)), 'i');
  const bookOr = [{ title: rx }];
  if (isbn) bookOr.push({ isbn: rx });
  const [students, books] = await Promise.all([
    User.find({ role: 'student', $or: [{ name: rx }, { studentId: rx }] }).select('_id').lean(),
    Book.find({ $or: bookOr }).select('_id').lean(),
  ]);
  return { $or: [{ student: { $in: students.map((s) => s._id) } }, { book: { $in: books.map((b) => b._id) } }] };
}

const pageInfo = (total, page, limit) => ({ total, page, limit, pages: Math.max(Math.ceil(total / limit), 1) });

module.exports = { pageOf, txSearch, pageInfo };
