const router = require('express').Router();
const User = require('../models/User');
const Tx = require('../models/Transaction');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError, escapeRegex } = require('../utils/http');
const { passwordProblem } = require('../utils/security');
const audit = require('../utils/audit');
const crypto = require('crypto');
const { toObjects } = require('../utils/csv');

// GET /api/users?role=&q=   (librarian: students only, admin: everyone)
router.get('/', protect, authorize('librarian', 'admin'), wrap(async (req, res) => {
  const filter = {};
  if (req.user.role === 'librarian') filter.role = 'student';
  else if (req.query.role) filter.role = req.query.role;
  if (req.query.q && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: rx }, { studentId: rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  const counts = await Tx.aggregate([{ $match: { status: 'issued', student: { $in: users.map((u) => u._id) } } }, { $group: { _id: '$student', n: { $sum: 1 } } }]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({ users: users.map((u) => { delete u.password; return { ...u, activeLoans: map[String(u._id)] || 0 }; }) });
}));

// POST /api/users/import   { csv, dryRun }   (admin) - creates student accounts
// Columns: name, studentId, email (required); department, batch, password (optional).
// Students without a password get a temporary one, returned once in `credentials` (give it to them, or they can use "Forgot password").
router.post('/import', protect, authorize('admin'), wrap(async (req, res) => {
  const { headers, records } = toObjects(req.body.csv);
  const missing = ['name', 'studentid', 'email'].filter((h) => !headers.includes(h));
  if (missing.length) throw httpError(400, `The file is missing these columns: ${missing.map((m) => (m === 'studentid' ? 'studentId' : m)).join(', ')}`);
  if (!records.length) throw httpError(400, 'The file has no rows');
  if (records.length > 300) throw httpError(400, 'Import at most 300 students at a time');

  const dry = req.body.dryRun === true;
  const seenId = new Set(), seenMail = new Set(), errors = [], credentials = [];
  let ok = 0;
  for (const r of records) {
    try {
      const email = r.email.toLowerCase();
      if (!r.name || !r.studentid || !email) throw new Error('name, student ID and email are required');
      if (seenId.has(r.studentid) || seenMail.has(email)) throw new Error('this student ID or email appears twice in the file');
      seenId.add(r.studentid); seenMail.add(email);
      let password = r.password, generated = false;
      if (password) { const problem = passwordProblem(password); if (problem) throw new Error(problem); }
      else { password = `Dl${crypto.randomBytes(4).toString('hex')}7`; generated = true; }
      const data = { name: r.name, studentId: r.studentid, email, department: r.department, batch: r.batch, password, role: 'student' };
      if (dry) {
        await new User(data).validate();
        if (await User.exists({ $or: [{ email }, { studentId: r.studentid }] })) throw new Error('this student ID or email is already registered');
      } else await User.create(data);
      if (generated && !dry) credentials.push({ studentId: r.studentid, email, password });
      ok++;
    } catch (e) {
      errors.push({ row: r._line, message: e.name === 'ValidationError' ? Object.values(e.errors).map((x) => x.message).join(', ') : e.code === 11000 ? 'this student ID or email is already registered' : e.message });
    }
  }
  if (!dry && ok) await audit(req, 'user.import', 'User', '', `${ok} students imported, ${errors.length} skipped`);
  res.json({ dryRun: dry, total: records.length, created: ok, failed: errors.length, errors: errors.slice(0, 50), credentials });
}));

// POST /api/users   (admin creates any user)
router.post('/', protect, authorize('admin'), wrap(async (req, res) => {
  const { name, email, role, studentId, department, batch, password } = req.body;
  if (!['student', 'librarian', 'admin'].includes(role)) throw httpError(400, 'Choose a valid role');
  if (role === 'student' && !studentId) throw httpError(400, 'Student ID is required for students');
  const problem = passwordProblem(password);
  if (problem) throw httpError(400, problem);
  const data = { name, email, role, department, batch, password };
  if (role === 'student') data.studentId = studentId;
  const created = await User.create(data);
  await audit(req, 'user.create', 'User', created._id, `${role}: ${email}`);
  res.status(201).json({ user: created });
}));

// PUT /api/users/:id   (admin)
router.put('/:id', protect, authorize('admin'), wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  const { name, email, role, studentId, department, batch, password, active } = req.body;
  if (String(user._id) === String(req.user._id) && (active === false || (role && role !== 'admin')))
    throw httpError(400, 'You cannot disable or demote your own account');
  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (role !== undefined) user.role = role;
  if (department !== undefined) user.department = department;
  if (batch !== undefined) user.batch = batch;
  if (active !== undefined) user.active = active;
  if (user.role === 'student') { if (studentId !== undefined) user.studentId = studentId; }
  else user.studentId = undefined;
  const wasActive = user.active, oldRole = user.role;
  if (password) {
    const problem = passwordProblem(password);
    if (problem) throw httpError(400, problem);
    user.password = password;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // an admin reset signs the user out everywhere
  }
  if (active === false || (role && role !== oldRole)) user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await audit(req, 'user.update', 'User', user._id, [password && 'password reset', role && role !== oldRole && `role ${oldRole} -> ${role}`, active !== undefined && active !== wasActive && (active ? 'enabled' : 'disabled')].filter(Boolean).join(', ') || 'details edited');
  res.json({ user });
}));

// DELETE /api/users/:id   (admin) - users with history should be disabled instead
router.delete('/:id', protect, authorize('admin'), wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw httpError(400, 'You cannot delete your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  if (await Tx.exists({ $or: [{ student: user._id }, { issuedBy: user._id }, { returnedBy: user._id }] }))
    throw httpError(400, 'This user has borrowing records. Disable the account instead of deleting it');
  await user.deleteOne();
  await audit(req, 'user.delete', 'User', user._id, user.email);
  res.json({ message: 'User deleted' });
}));

// GET /api/users/:id/profile   librarian/admin student profile with borrowing activity
router.get('/:id/profile', protect, authorize('librarian', 'admin'), wrap(async (req, res) => {
  const student = await User.findById(req.params.id);
  if (!student || student.role !== 'student') throw httpError(404, 'Student not found');

  const Setting = require('../models/Setting');
  const Reservation = require('../models/Reservation');
  const { decorate, UNPAID } = require('../utils/fine');
  const [transactions, unpaidFines, reservations, settings] = await Promise.all([
    Tx.find({ student: student._id }).sort({ issueDate: -1 }).populate('book', 'title author isbn coverImage').populate('issuedBy', 'name').populate('returnedBy', 'name'),
    Tx.find({ student: student._id, ...UNPAID }).populate('book', 'title'),
    Reservation.find({ student: student._id }).sort({ reservedAt: -1 }).limit(20).populate('book', 'title author coverImage'),
    Setting.get(),
  ]);

  const issued = transactions.filter((tx) => tx.status === 'issued');
  const returned = transactions.filter((tx) => tx.status === 'returned');
  const overdue = issued.map((tx) => decorate(tx, settings.finePerDay)).filter((tx) => tx.isOverdue);

  res.json({
    student: { ...student.toObject(), password: undefined, activeLoans: issued.length },
    summary: {
      activeLoans: issued.length,
      returnedLoans: returned.length,
      overdueLoans: overdue.length,
      unpaidFine: unpaidFines.reduce((sum, tx) => sum + tx.fineAmount, 0),
      totalTransactions: transactions.length,
    },
    transactions: transactions.map((tx) => decorate(tx, settings.finePerDay)),
    reservations,
  });
}));

// POST /api/users/student   librarian/admin creates a student account
router.post('/student', protect, authorize('librarian', 'admin'), wrap(async (req, res) => {
  const { name, email, studentId, department, batch, password } = req.body;
  if (!name?.trim() || !email?.trim() || !studentId?.trim()) throw httpError(400, 'Name, email and Student ID are required');
  const problem = passwordProblem(password);
  if (problem) throw httpError(400, problem);
  const created = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), role: 'student', studentId: studentId.trim(), department: department?.trim() || '', batch: batch?.trim() || '', password });
  await audit(req, 'user.create', 'User', created._id, `student: ${created.email}`);
  res.status(201).json({ user: created });
}));

// PUT /api/users/:id/student   librarian/admin edits only student information
router.put('/:id/student', protect, authorize('librarian', 'admin'), wrap(async (req, res) => {
  const student = await User.findById(req.params.id);
  if (!student || student.role !== 'student') throw httpError(404, 'Student not found');
  const { name, email, studentId, department, batch, password, active } = req.body;

  if (name !== undefined) student.name = String(name).trim();
  if (email !== undefined) student.email = String(email).trim().toLowerCase();
  if (studentId !== undefined) student.studentId = String(studentId).trim();
  if (department !== undefined) student.department = String(department).trim();
  if (batch !== undefined) student.batch = String(batch).trim();
  if (typeof active === 'boolean') student.active = active;
  if (password) {
    const problem = passwordProblem(password);
    if (problem) throw httpError(400, problem);
    student.password = password;
  }
  if (password || typeof active === 'boolean') student.tokenVersion = (student.tokenVersion || 0) + 1;

  await student.save();
  await audit(req, 'user.update', 'User', student._id, 'librarian updated student details');
  res.json({ user: student });
}));

module.exports = router;
