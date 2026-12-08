// Automated API tests that run against a REAL MongoDB.
//   1. Start MongoDB.   2. Set MONGO_URI_TEST in server/.env (database name must contain "test" - it is ERASED).
//   3. cd server && npm test
process.env.NODE_ENV = 'test';
require('dotenv').config();
const uri = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/diu_library_test';
if (!/test/i.test(uri.split('/').pop())) { console.error('MONGO_URI_TEST must point to a database whose name contains "test". Tests erase it.'); process.exit(1); }
process.env.MONGO_URI = uri;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.AUTH_RATE_MAX = '100000';
process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
process.env.PAYMENT_MODE = 'sandbox';
// Uploaded covers go to a throw-away folder so tests never touch the real server/uploads
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'diu-uploads-'));
process.env.UPLOAD_DIR = uploadDir;

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');
const Book = require('../models/Book');
const Category = require('../models/Category');
const Tx = require('../models/Transaction');
const Reservation = require('../models/Reservation');
const Setting = require('../models/Setting');
const { outbox } = require('../utils/mailer');
const jobs = require('../utils/jobs');

const DAY = 86400000;
let server, base, cat;
const tokens = {};

async function call(method, path, body, token) {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, type, headers: res.headers, body: type.includes('json') ? await res.json() : await res.text() };
}
// Sends raw bytes (used for image uploads)
async function callRaw(method, p, body, token, contentType) {
  const res = await fetch(base + p, { method, headers: { 'Content-Type': contentType, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, type, body: type.includes('json') ? await res.json() : await res.text() };
}
const PNG = (extra = 32) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(extra, 1)]);
const JPG = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);
const WEBP = () => Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(32, 3)]);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const login = async (identifier, password) => (await call('POST', '/api/auth/login', { identifier, password })).body.token;
const newBook = (title, isbn, copies = 1) => Book.create({ title, author: 'Test Author', isbn, category: cat._id, totalCopies: copies, availableCopies: copies });
const lastMail = (to) => [...outbox].reverse().find((m) => m.to === to);
const codeIn = (mail) => /(\d{6})/.exec(mail.text)[1];

before(async () => {
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all([User, Book, Category, Tx, Reservation, Setting].map((m) => m.init()));
  await Setting.create({ borrowDays: 14, maxBooks: 3, finePerDay: 5, holdDays: 2 });
  cat = await Category.create({ name: 'Testing' });
  await User.create([
    { name: 'Admin', email: 'admin@t.test', password: 'Admin@123', role: 'admin' },
    { name: 'Lib', email: 'lib@t.test', password: 'Lib@1234', role: 'librarian' },
    { name: 'Stu One', email: 's1@t.test', studentId: 'T-1', password: 'Student@123', role: 'student' },
    { name: 'Stu Two', email: 's2@t.test', studentId: 'T-2', password: 'Student@123', role: 'student' },
    { name: 'Stu Three', email: 's3@t.test', studentId: 'T-3', password: 'Student@123', role: 'student' },
  ]);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
  tokens.admin = await login('admin@t.test', 'Admin@123');
  tokens.lib = await login('lib@t.test', 'Lib@1234');
  tokens.s1 = await login('T-1', 'Student@123');
  tokens.s2 = await login('s2@t.test', 'Student@123');
});

after(async () => {
  fs.rmSync(uploadDir, { recursive: true, force: true });
  jobs.stop();
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState) await mongoose.disconnect();
});

describe('auth: email verification and password reset', () => {
  test('wrong password is rejected', async () => {
    assert.equal((await call('POST', '/api/auth/login', { identifier: 's1@t.test', password: 'nope' })).status, 401);
  });

  test('register with verification on: login is blocked until the emailed code is entered', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    try {
      const form = { name: 'New Kid', studentId: 'T-9', email: 'new@t.test', department: 'SWE', batch: '40', password: 'Newpass123', confirmPassword: 'Newpass123' };
      const reg = await call('POST', '/api/auth/register', form);
      assert.equal(reg.status, 201); assert.equal(reg.body.needsVerification, true); assert.equal(reg.body.token, undefined);
      const blocked = await call('POST', '/api/auth/login', { identifier: 'new@t.test', password: 'Newpass123' });
      assert.equal(blocked.status, 403); assert.equal(blocked.body.needsVerification, true);
      assert.equal((await call('POST', '/api/auth/verify-email', { email: 'new@t.test', code: '000000' })).status, 400);
      const ok = await call('POST', '/api/auth/verify-email', { email: 'new@t.test', code: codeIn(lastMail('new@t.test')) });
      assert.equal(ok.status, 200); assert.ok(ok.body.token);
      assert.equal((await call('POST', '/api/auth/login', { identifier: 'new@t.test', password: 'Newpass123' })).status, 200);
    } finally { process.env.REQUIRE_EMAIL_VERIFICATION = 'false'; }
  });

  test('forgot password: code resets the password, old password stops working, code works once', async () => {
    assert.equal((await call('POST', '/api/auth/forgot-password', { email: 's3@t.test' })).status, 200);
    const code = codeIn(lastMail('s3@t.test'));
    assert.equal((await call('POST', '/api/auth/reset-password', { email: 's3@t.test', code, newPassword: 'short' })).status, 400);
    assert.equal((await call('POST', '/api/auth/reset-password', { email: 's3@t.test', code, newPassword: 'Brandnew123' })).status, 200);
    assert.equal((await call('POST', '/api/auth/reset-password', { email: 's3@t.test', code, newPassword: 'Another123' })).status, 400);
    assert.equal((await call('POST', '/api/auth/login', { identifier: 's3@t.test', password: 'Student@123' })).status, 401);
    assert.equal((await call('POST', '/api/auth/login', { identifier: 's3@t.test', password: 'Brandnew123' })).status, 200);
  });

  test('forgot password gives the same answer for unknown emails and sends nothing', async () => {
    const before = outbox.length;
    const r = await call('POST', '/api/auth/forgot-password', { email: 'ghost@t.test' });
    assert.equal(r.status, 200); assert.equal(outbox.length, before);
  });

  test('a reset code stops working after 5 wrong tries', async () => {
    await call('POST', '/api/auth/forgot-password', { email: 's2@t.test' });
    const code = codeIn(lastMail('s2@t.test'));
    for (let i = 0; i < 5; i++) await call('POST', '/api/auth/reset-password', { email: 's2@t.test', code: '999999', newPassword: 'Whatever123' });
    assert.equal((await call('POST', '/api/auth/reset-password', { email: 's2@t.test', code, newPassword: 'Whatever123' })).status, 400);
  });
});

describe('loans, fines and online payment', () => {
  test('two librarians issuing the last copy at once: exactly one succeeds', async () => {
    const book = await newBook('Last Copy', 'ISBN-LAST', 1);
    const results = await Promise.all(['T-1', 'T-2'].map((studentId) => call('POST', '/api/transactions/issue', { studentId, bookId: book._id }, tokens.lib)));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
    assert.equal((await Book.findById(book._id)).availableCopies, 0);
  });

  test('late return makes an unpaid fine that blocks borrowing; paying online clears it', async () => {
    const s = await User.findOne({ studentId: 'T-3' });
    const book = await newBook('Late Book', 'ISBN-LATE', 2);
    await Book.updateOne({ _id: book._id }, { $inc: { availableCopies: -1 } });
    const tx = await Tx.create({ student: s._id, book: book._id, issueDate: new Date(Date.now() - 20 * DAY), dueDate: new Date(Date.now() - 4 * DAY) });
    const ret = await call('POST', `/api/transactions/${tx._id}/return`, {}, tokens.lib);
    assert.equal(ret.status, 200); assert.equal(ret.body.fine, 20); // 4 days x Tk 5

    const other = await newBook('Another', 'ISBN-OTHER', 2);
    assert.equal((await call('POST', '/api/transactions/issue', { studentId: 'T-3', bookId: other._id }, tokens.lib)).status, 400);

    const t3 = await login('T-3', 'Brandnew123');
    const init = await call('POST', '/api/payments/initiate', { fineId: tx._id, method: 'bkash' }, t3);
    assert.equal(init.status, 201); assert.equal(init.body.payment.amount, 20);
    const pid = init.body.payment._id;
    assert.equal((await call('POST', `/api/payments/${pid}/confirm`, { payerNumber: '123', otp: '123456' }, t3)).status, 400);
    assert.equal((await call('POST', `/api/payments/${pid}/confirm`, { payerNumber: '01712345678', otp: '000000' }, t3)).status, 402);
    const paid = await call('POST', `/api/payments/${pid}/confirm`, { payerNumber: '01712345678', otp: '123456' }, t3);
    assert.equal(paid.status, 200); assert.ok(paid.body.trxId);
    const done = await Tx.findById(tx._id);
    assert.equal(done.fineStatus, 'paid'); assert.equal(done.paymentMethod, 'bkash');
    assert.equal((await call('POST', `/api/payments/${pid}/confirm`, { payerNumber: '01712345678', otp: '123456' }, t3)).status, 400);
    assert.equal((await call('POST', '/api/transactions/issue', { studentId: 'T-3', bookId: other._id }, tokens.lib)).status, 201);
  });

  test('a student cannot pay someone else\'s fine; a declined card fails the payment', async () => {
    const s2 = await User.findOne({ studentId: 'T-2' });
    const book = await newBook('Fine Two', 'ISBN-F2', 1);
    const tx = await Tx.create({ student: s2._id, book: book._id, status: 'returned', issueDate: new Date(Date.now() - 30 * DAY), dueDate: new Date(Date.now() - 10 * DAY), returnDate: new Date(Date.now() - 5 * DAY), fineAmount: 25, fineStatus: 'unpaid' });
    assert.equal((await call('POST', '/api/payments/initiate', { fineId: tx._id, method: 'card' }, tokens.s1)).status, 404);
    const tok2 = await login('s2@t.test', 'Student@123').catch(() => null) || tokens.s2;
    const init = await call('POST', '/api/payments/initiate', { fineId: tx._id, method: 'card' }, tok2);
    assert.equal(init.status, 201);
    const bad = await call('POST', `/api/payments/${init.body.payment._id}/confirm`, { cardNumber: '4000000000000002', expiry: '12/45', cvv: '123' }, tok2);
    assert.equal(bad.status, 402);
    assert.equal((await Tx.findById(tx._id)).fineStatus, 'unpaid');
  });
});

describe('reservations and background jobs', () => {
  test('returned copy is held for the first student; an uncollected hold expires through the job', async () => {
    const book = await newBook('Popular', 'ISBN-POP', 1);
    const issued = await call('POST', '/api/transactions/issue', { studentId: 'T-1', bookId: book._id }, tokens.lib);
    assert.equal(issued.status, 201);
    const tok2 = await login('T-2', 'Student@123').catch(() => null);
    const t2 = tok2 || tokens.s2;
    const reserve = await call('POST', '/api/reservations', { bookId: book._id }, t2);
    assert.equal(reserve.status, 201);
    await call('POST', `/api/transactions/${issued.body.transaction._id}/return`, {}, tokens.lib);
    const r = await Reservation.findOne({ book: book._id });
    assert.equal(r.status, 'ready');
    await Reservation.updateOne({ _id: r._id }, { expiresAt: new Date(Date.now() - 1000) });
    assert.equal(await jobs.holdExpiry(), 1);
    assert.equal((await Reservation.findById(r._id)).status, 'expired');
  });
});

describe('reports and CSV import', () => {
  test('fines, reservations and most-borrowed reports return rows; CSV downloads work', async () => {
    for (const type of ['fines', 'reservations', 'popular']) {
      const r = await call('GET', `/api/reports/${type}`, null, tokens.admin);
      assert.equal(r.status, 200); assert.ok(r.body.columns.length); assert.ok(r.body.rows.length, `${type} should have rows`);
      assert.ok(r.body.basis, `${type} should say which date the range uses`);
      const csv = await call('GET', `/api/reports/${type}/csv`, null, tokens.admin);
      assert.equal(csv.status, 200); assert.match(csv.type, /text\/csv/);
    }
  });

  test('librarians can open only the fines, reservations and most-borrowed reports (and their CSV)', async () => {
    for (const type of ['fines', 'reservations', 'popular']) {
      assert.equal((await call('GET', `/api/reports/${type}`, null, tokens.lib)).status, 200, `${type} table`);
      const csv = await call('GET', `/api/reports/${type}/csv`, null, tokens.lib);
      assert.equal(csv.status, 200, `${type} csv`); assert.match(csv.type, /text\/csv/);
    }
    for (const type of ['inventory', 'borrowed', 'returned', 'overdue', 'history', 'monthly']) {
      assert.equal((await call('GET', `/api/reports/${type}`, null, tokens.lib)).status, 403, `${type} table`);
      assert.equal((await call('GET', `/api/reports/${type}/csv`, null, tokens.lib)).status, 403, `${type} csv`);
      assert.equal((await call('GET', `/api/reports/${type}`, null, tokens.admin)).status, 200, `admin ${type}`);
    }
    assert.equal((await call('GET', '/api/reports/fines', null, tokens.s1)).status, 403); // students never
    assert.equal((await call('GET', '/api/reports/fines')).status, 401);
    assert.equal((await call('GET', '/api/reports/nonsense', null, tokens.admin)).status, 404);
    assert.equal((await call('GET', '/api/reports/stats', null, tokens.lib)).status, 200); // dashboard numbers still work
  });

  test('date range filter: each report uses its own date and the To day is included', async () => {
    const s1 = await User.findOne({ studentId: 'T-1' });
    const [bLoan, bFine] = await Promise.all([newBook('Old Loan', 'ISBN-OLD1', 1), newBook('Old Fine', 'ISBN-OLD2', 1)]);
    const at = (d) => new Date(`${d}T12:00:00`);
    await Tx.create([
      { student: s1._id, book: bLoan._id, status: 'returned', issueDate: at('2020-03-10'), dueDate: at('2020-03-24'), returnDate: at('2020-03-12') },
      { student: s1._id, book: bFine._id, status: 'returned', issueDate: at('2020-03-01'), dueDate: at('2020-03-10'), returnDate: at('2020-03-20'), fineAmount: 50, fineStatus: 'unpaid' },
    ]);
    const get = (type, qs, tok = tokens.admin) => call('GET', `/api/reports/${type}?${qs}`, null, tok);
    const titles = (r) => r.body.rows.map((x) => x[2]).sort();

    // history uses the issue date
    assert.deepEqual(titles(await get('history', 'from=2020-03-01&to=2020-03-31')), ['Old Fine', 'Old Loan']);
    assert.deepEqual(titles(await get('history', 'from=2020-03-05&to=2020-03-31')), ['Old Loan']);
    assert.equal((await get('history', 'from=2020-04-01&to=2020-04-30')).body.rows.length, 0);
    assert.equal((await get('history', 'from=2020-03-10&to=2020-03-10')).body.rows.length, 1, 'a one-day range includes that whole day');
    assert.equal((await get('history', 'to=2020-03-09')).body.rows.some((x) => x[2] === 'Old Loan'), false);
    assert.deepEqual((await get('history', 'from=2020-03-05&to=2020-03-31')).body.range, { from: '2020-03-05', to: '2020-03-31' });

    // returned uses the return date: Old Loan came back 12 Mar, Old Fine 20 Mar
    assert.deepEqual(titles(await get('returned', 'from=2020-03-15&to=2020-03-31')), ['Old Fine']);

    // fines use the return date and work for librarians too
    const fines = await get('fines', 'from=2020-03-15&to=2020-03-25', tokens.lib);
    assert.equal(fines.status, 200); assert.equal(fines.body.rows.length, 1); assert.equal(fines.body.rows[0][2], 'Old Fine');
    assert.equal((await get('fines', 'from=2020-03-21&to=2020-03-31', tokens.lib)).body.rows.length, 0);

    // most borrowed counts only loans issued inside the range
    const pop = await get('popular', 'from=2020-03-05&to=2020-03-31', tokens.lib);
    assert.equal(pop.body.rows.length, 1); assert.equal(pop.body.rows[0][1], 'Old Loan'); assert.equal(pop.body.rows[0][4], 1);

    // reservations use the date they were made
    assert.equal((await get('reservations', 'from=2000-01-01&to=2000-12-31', tokens.lib)).body.rows.length, 0);
    const tomorrow = new Date(Date.now() + DAY);
    assert.ok((await get('reservations', `from=2000-01-01&to=${ymd(tomorrow)}`, tokens.lib)).body.rows.length > 0);

    // inventory uses the date the book was added
    assert.equal((await get('inventory', 'from=2000-01-01&to=2000-12-31')).body.rows.length, 0);
    assert.ok((await get('inventory', `from=2000-01-01&to=${ymd(tomorrow)}`)).body.rows.length > 0);

    // overdue and borrowed accept the range too (nothing was due or issued in 2020 that is still open)
    for (const type of ['overdue', 'borrowed']) assert.equal((await get(type, 'from=2020-01-01&to=2020-12-31')).body.rows.length, 0, type);

    // monthly: one row per month of the range, counts clipped to the range
    const m = await get('monthly', 'from=2020-01-15&to=2020-03-10');
    assert.deepEqual(m.body.rows.map((x) => x[0]), ['Jan 20', 'Feb 20', 'Mar 20']);
    assert.deepEqual(m.body.rows[2].slice(1), [2, 0]); // 1-10 Mar: both loans were issued; neither was returned yet (returns were 12 and 20 Mar)
    assert.deepEqual((await get('monthly', 'from=2020-03-01&to=2020-03-31')).body.rows[0].slice(1), [2, 2]);
    assert.equal((await get('monthly', '')).body.rows.length, 12, 'default is the last 12 months');
    assert.equal((await get('monthly', 'from=2015-01-01&to=2020-01-01')).status, 400, 'more than 36 months is refused');

    // the CSV honours the range and says so in the file name
    const csv2 = await call('GET', '/api/reports/fines/csv?from=2020-03-15&to=2020-03-25', null, tokens.lib);
    assert.equal(csv2.status, 200); assert.match(csv2.headers.get('content-disposition'), /2020-03-15_to_2020-03-25/);
    assert.match(csv2.body, /Old Fine/); assert.doesNotMatch(csv2.body, /Late Book/);
  });

  test('date range filter rejects bad dates', async () => {
    for (const qs of ['from=abc', 'from=2020-13-45', 'to=2020-02-31', 'from=2020-03-10&to=2020-03-01', 'from[]=2020-01-01']) {
      assert.equal((await call('GET', `/api/reports/history?${qs}`, null, tokens.admin)).status, 400, qs);
    }
    assert.equal((await call('GET', '/api/reports/fines/csv?from=nope', null, tokens.lib)).status, 400);
  });

  test('book import: dry run changes nothing, real run skips bad and duplicate rows', async () => {
    const csv = ['Title,Author,ISBN,Category,Copies,Year', 'Imported One,Auth A,IMP-1,Testing,2,2020', '"Imported, Two",Auth B,IMP-2,Brand New Category,1,', 'Bad Copies,Auth C,IMP-3,Testing,zero,', 'Dup,Auth D,IMP-1,Testing,1,'].join('\r\n');
    const dry = await call('POST', '/api/books/import', { csv, dryRun: true }, tokens.lib);
    assert.equal(dry.status, 200); assert.equal(dry.body.created, 2); assert.equal(dry.body.failed, 2);
    assert.equal(await Book.countDocuments({ isbn: /^IMP-/ }), 0);
    const real = await call('POST', '/api/books/import', { csv }, tokens.lib);
    assert.equal(real.body.created, 2); assert.equal(await Book.countDocuments({ isbn: /^IMP-/ }), 2);
    assert.ok(await Category.findOne({ name: 'Brand New Category' }));
    assert.ok(await Book.findOne({ title: 'Imported, Two' }));
    assert.equal((await call('POST', '/api/books/import', { csv: 'Title,Author\nx,y' }, tokens.lib)).status, 400);
  });

  test('student import (admin only): generated passwords can log in', async () => {
    const csv = 'Name,Student ID,Email,Department,Batch,Password\nImp Student,IMP-S1,imp1@t.test,SWE,41,\nImp Two,IMP-S2,imp2@t.test,SWE,41,Chosen123';
    assert.equal((await call('POST', '/api/users/import', { csv }, tokens.lib)).status, 403);
    const r = await call('POST', '/api/users/import', { csv }, tokens.admin);
    assert.equal(r.body.created, 2); assert.equal(r.body.credentials.length, 1);
    assert.equal((await call('POST', '/api/auth/login', { identifier: 'IMP-S1', password: r.body.credentials[0].password })).status, 200);
    assert.equal((await call('POST', '/api/auth/login', { identifier: 'imp2@t.test', password: 'Chosen123' })).status, 200);
    assert.equal((await call('POST', '/api/users/import', { csv }, tokens.admin)).body.created, 0);
  });
});

describe('transactions and fines lists: search and pagination run in the database', () => {
  before(async () => {
    const pat = await User.create({ name: 'Pagetest Pat', email: 'pg1@t.test', studentId: 'PG-1', password: 'Student@123', role: 'student' });
    const at = (d) => new Date(`2021-01-${String(d).padStart(2, '0')}T12:00:00`);
    const books = [];
    for (let i = 1; i <= 7; i++) books.push(await newBook(`Pagebook ${i}`, `PG-B-${i}`, 1));
    // 7 returned loans, all with a fine: 1-4 unpaid (Tk 10 each), 5-7 paid
    await Tx.create(books.map((b, k) => {
      const i = k + 1;
      return { student: pat._id, book: b._id, status: 'returned', issueDate: at(i), dueDate: at(i + 14), returnDate: at(i + 20), fineAmount: 10, fineStatus: i <= 4 ? 'unpaid' : 'paid', ...(i > 4 ? { finePaidAt: at(i + 21), paymentMethod: 'cash' } : {}) };
    }));
    // 2 overdue loans: 3 and 10 days late (2.5 / 9.5 days ago rounds up to 3 / 10), Tk 5 a day -> Tk 65
    await Tx.create([
      { student: pat._id, book: books[0]._id, dueDate: new Date(Date.now() - 2.5 * DAY), issueDate: new Date(Date.now() - 20 * DAY) },
      { student: pat._id, book: books[1]._id, dueDate: new Date(Date.now() - 9.5 * DAY), issueDate: new Date(Date.now() - 30 * DAY) },
    ]);
  });
  const get = (p, tok = tokens.lib) => call('GET', p, null, tok);

  test('transactions: pages are cut in MongoDB, newest first, with the real total', async () => {
    const p1 = await get('/api/transactions?status=returned&q=Pagetest&limit=3&page=1');
    assert.equal(p1.status, 200);
    assert.equal(p1.body.transactions.length, 3); assert.equal(p1.body.total, 7); assert.equal(p1.body.pages, 3); assert.equal(p1.body.page, 1); assert.equal(p1.body.limit, 3);
    assert.deepEqual(p1.body.transactions.map((t) => t.book.title), ['Pagebook 7', 'Pagebook 6', 'Pagebook 5']);
    const p3 = await get('/api/transactions?status=returned&q=Pagetest&limit=3&page=3');
    assert.deepEqual(p3.body.transactions.map((t) => t.book.title), ['Pagebook 1']);
    const past = await get('/api/transactions?status=returned&q=Pagetest&limit=3&page=9');
    assert.equal(past.body.transactions.length, 0); assert.equal(past.body.total, 7);
    assert.equal((await get('/api/transactions?limit=1000')).body.limit, 100, 'page size is capped');
    assert.equal((await get('/api/transactions')).body.page, 1, 'no page given means page 1');
  });

  test('transactions: search matches student name, student ID, book title and ISBN, and treats the text literally', async () => {
    const total = async (q, status = 'returned') => (await get(`/api/transactions?${new URLSearchParams({ status, q })}`)).body.total;
    assert.equal(await total('pagetest pat'), 7);   // name, any case
    assert.equal(await total('pg-1'), 7);           // student ID
    assert.equal(await total('Pagebook 3'), 1);     // book title
    assert.equal(await total('PG-B-5'), 1);         // ISBN
    assert.equal(await total('nobody-has-this'), 0);
    assert.equal(await total('.*'), 0);             // regex characters are escaped, not run
    assert.equal(await total('('), 0);              // and cannot crash the server
  });

  test('transactions: overdue list shows the total fine across all pages', async () => {
    const r = await get('/api/transactions?status=overdue&q=PG-1&limit=1&page=1');
    assert.equal(r.body.total, 2); assert.equal(r.body.pages, 2); assert.equal(r.body.transactions.length, 1);
    assert.equal(r.body.summary.totalFine, 65);
    assert.equal((await get('/api/transactions?status=returned&q=PG-1')).body.summary, undefined);
  });

  test('fines: search, pages and the unpaid total are all computed in MongoDB', async () => {
    const f1 = await get('/api/fines?status=unpaid&q=PG-1&limit=2&page=1');
    assert.equal(f1.status, 200);
    assert.equal(f1.body.total, 4); assert.equal(f1.body.pages, 2); assert.equal(f1.body.fines.length, 2);
    assert.equal(f1.body.totalUnpaid, 40, 'covers every page, not just this one');
    assert.deepEqual(f1.body.fines.map((x) => x.book.title), ['Pagebook 4', 'Pagebook 3']); // newest return first
    const f2 = await get('/api/fines?status=unpaid&q=PG-1&limit=2&page=2');
    assert.deepEqual(f2.body.fines.map((x) => x.book.title), ['Pagebook 2', 'Pagebook 1']);

    const paid = await get('/api/fines?status=paid&q=Pagebook 6');
    assert.equal(paid.body.total, 1); assert.equal(paid.body.totalUnpaid, 0);
    assert.equal((await get('/api/fines?status=unpaid&q=Pagebook 6')).body.total, 0);
    assert.equal((await get('/api/fines?status=all&q=Pagetest')).body.total, 7);
    assert.equal((await get('/api/fines?status=all&q=Pagetest&limit=3&page=3')).body.fines.length, 1);
    assert.equal((await get('/api/fines?q=.*')).body.total, 0);
  });

  test('both lists stay staff-only', async () => {
    assert.equal((await get('/api/transactions', tokens.s1)).status, 403);
    assert.equal((await get('/api/fines', tokens.s1)).status, 403);
    assert.equal((await get('/api/fines', null)).status, 401);
  });
});

describe('book cover upload', () => {
  const upload = (buf, type, tok = tokens.lib) => callRaw('POST', '/api/uploads/cover', buf, tok, type);
  const fileOf = (url) => path.join(uploadDir, 'covers', path.basename(url));
  const book = (isbn, coverImage) => ({ title: `Cover ${isbn}`, author: 'Cov Author', isbn, category: String(cat._id), totalCopies: 1, coverImage });

  test('JPG, PNG and WebP are stored with a random name and can be fetched back', async () => {
    for (const [buf, type, ext] of [[PNG(), 'image/png', 'png'], [JPG(), 'image/jpeg', 'jpg'], [WEBP(), 'image/webp', 'webp']]) {
      const r = await upload(buf, type);
      assert.equal(r.status, 201, type);
      assert.match(r.body.url, new RegExp(`^/uploads/covers/[a-f0-9]{32}\\.${ext}$`));
      assert.ok(fs.existsSync(fileOf(r.body.url)));
      const got = await fetch(base + r.body.url);
      assert.equal(got.status, 200); assert.equal(got.headers.get('content-type'), type);
      assert.equal(got.headers.get('x-content-type-options'), 'nosniff');
      assert.ok(Buffer.from(await got.arrayBuffer()).equals(buf));
    }
    const a = await upload(PNG(), 'image/png'), b = await upload(PNG(), 'image/png');
    assert.notEqual(a.body.url, b.body.url);
  });

  test('exactly 1 MB is accepted, one byte more is refused', async () => {
    assert.equal((await upload(PNG(1024 * 1024 - 8), 'image/png')).status, 201);
    const big = await upload(PNG(1024 * 1024 - 7), 'image/png');
    assert.equal(big.status, 413); assert.match(big.body.message, /1 MB/);
  });

  test('the type is checked on the server: wrong type, fake image, or mismatch are all refused', async () => {
    for (const type of ['image/svg+xml', 'image/gif', 'text/plain', 'application/octet-stream']) assert.equal((await upload(PNG(), type)).status, 415, type);
    assert.equal((await upload(Buffer.from('<html><script>alert(1)</script></html>'), 'image/png')).status, 400); // HTML renamed to .png
    assert.equal((await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'image/webp')).status, 400);
    assert.equal((await upload(PNG(), 'image/jpeg')).status, 400); // real PNG, claims JPEG
    assert.equal((await upload(Buffer.alloc(0), 'image/png')).status, 400);
    assert.equal((await upload(Buffer.from([0x89, 0x50]), 'image/png')).status, 400); // too short
  });

  test('only librarians and admins can upload', async () => {
    assert.equal((await upload(PNG(), 'image/png', tokens.s1)).status, 403);
    assert.equal((await upload(PNG(), 'image/png', null)).status, 401);
    assert.equal((await upload(PNG(), 'image/png', tokens.admin)).status, 201);
  });

  test('the uploads folder cannot be listed or escaped', async () => {
    assert.equal((await fetch(base + '/uploads/covers/')).status, 404);
    assert.ok([403, 404].includes((await fetch(base + '/uploads/%2e%2e/%2e%2e/package.json')).status));
    assert.ok([403, 404].includes((await fetch(base + '/uploads/covers/..%2f..%2fpackage.json')).status));
  });

  test('books accept a web link or an uploaded cover, and refuse anything else', async () => {
    const ok = await call('POST', '/api/books', book('ISBN-CV-URL', 'https://example.com/cover.jpg'), tokens.lib);
    assert.equal(ok.status, 201); assert.equal(ok.body.book.coverImage, 'https://example.com/cover.jpg');
    assert.equal((await call('POST', '/api/books', book('ISBN-CV-NONE', ''), tokens.lib)).status, 201, 'cover is optional');
    const up = await upload(PNG(), 'image/png');
    assert.equal((await call('POST', '/api/books', book('ISBN-CV-UP', up.body.url), tokens.lib)).status, 201);
    for (const bad of ['javascript:alert(1)', 'data:image/png;base64,AAAA', '/uploads/covers/../../.env', '/uploads/covers/x.svg', '/etc/passwd', 'ftp://x.test/a.png']) {
      assert.equal((await call('POST', '/api/books', book(`ISBN-CV-BAD${Math.random()}`, bad), tokens.lib)).status, 400, bad);
    }
  });

  test('replacing or removing a cover deletes the old uploaded file (unless another book still uses it)', async () => {
    const A = (await upload(PNG(5), 'image/png')).body.url, B = (await upload(JPG(), 'image/jpeg')).body.url;
    const one = (await call('POST', '/api/books', book('ISBN-CV-1', A), tokens.lib)).body.book;
    assert.ok(fs.existsSync(fileOf(A)));
    // replace A with B: A is deleted, B is kept
    assert.equal((await call('PUT', `/api/books/${one._id}`, book('ISBN-CV-1', B), tokens.lib)).status, 200);
    assert.equal(fs.existsSync(fileOf(A)), false); assert.ok(fs.existsSync(fileOf(B)));
    // a second book shares B: deleting the first book must not remove B
    const two = (await call('POST', '/api/books', book('ISBN-CV-2', B), tokens.lib)).body.book;
    assert.equal((await call('DELETE', `/api/books/${one._id}`, null, tokens.lib)).status, 200);
    assert.ok(fs.existsSync(fileOf(B)), 'still used by the other book');
    // switching the second book to a web link frees B
    assert.equal((await call('PUT', `/api/books/${two._id}`, book('ISBN-CV-2', 'https://example.com/new.png'), tokens.lib)).status, 200);
    assert.equal(fs.existsSync(fileOf(B)), false);
    // deleting a book removes its own uploaded cover
    const C = (await upload(WEBP(), 'image/webp')).body.url;
    const three = (await call('POST', '/api/books', book('ISBN-CV-3', C), tokens.lib)).body.book;
    assert.equal((await call('DELETE', `/api/books/${three._id}`, null, tokens.lib)).status, 200);
    assert.equal(fs.existsSync(fileOf(C)), false);
  });
});
