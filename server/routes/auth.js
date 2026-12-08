const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { passwordProblem } = require('../utils/security');
const audit = require('../utils/audit');
const { issueCode, checkCode, tooSoon } = require('../utils/codes');
const { sendMail, verificationRequired } = require('../utils/mailer');

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const sign = (user) => jwt.sign({ id: user._id, tv: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: '7d' });
const str = (v) => (typeof v === 'string' ? v.trim() : '');

const sendVerification = (user, code) => sendMail({ to: user.email, subject: 'Verify your DIU Library account',
  text: `Hello ${user.name},\n\nYour verification code is ${code}. It expires in 15 minutes.\n\nIf you did not create this account, you can ignore this email.\n\nDIU Library` });
const sendReset = (user, code) => sendMail({ to: user.email, subject: 'DIU Library password reset code',
  text: `Hello ${user.name},\n\nYour password reset code is ${code}. It expires in 15 minutes.\n\nIf you did not ask for this, you can ignore this email. Your password has not changed.\n\nDIU Library` });

// POST /api/auth/register  (students only)
router.post('/register', wrap(async (req, res) => {
  const name = str(req.body.name), studentId = str(req.body.studentId), email = str(req.body.email).toLowerCase();
  const department = str(req.body.department), batch = str(req.body.batch);
  const { password, confirmPassword } = req.body;
  if (!name || !studentId || !email || !department || !batch || !password) throw httpError(400, 'Please fill in all required fields');
  const problem = passwordProblem(password);
  if (problem) throw httpError(400, problem);
  if (password !== confirmPassword) throw httpError(400, 'Passwords do not match');
  if (await User.findOne({ email })) throw httpError(409, 'This email is already registered');
  if (await User.findOne({ studentId })) throw httpError(409, 'This Student ID is already registered');
  // Role is always "student" here - nobody can register as admin/librarian
  const needsVerify = verificationRequired();
  const user = await User.create({ name, studentId, email, department, batch, password, role: 'student', emailVerified: !needsVerify });
  await audit(req, 'auth.register', 'User', user._id, `New student ${studentId}`, user);
  if (needsVerify) {
    await sendVerification(user, await issueCode(user, 'emailCode'));
    return res.status(201).json({ needsVerification: true, email: user.email, message: 'Account created. Enter the code we emailed you' });
  }
  res.status(201).json({ token: sign(user), user });
}));

// POST /api/auth/login  (email or student ID). Locks the account for 15 minutes after 5 wrong passwords.
router.post('/login', wrap(async (req, res) => {
  const identifier = str(req.body.identifier), password = req.body.password;
  if (!identifier || typeof password !== 'string' || !password) throw httpError(400, 'Enter your email or Student ID and password');
  const user = await User.findOne({ $or: [{ email: identifier.toLowerCase() }, { studentId: identifier }] }).select('+password');
  const now = new Date();

  if (user && user.lockUntil && user.lockUntil > now) {
    const mins = Math.ceil((user.lockUntil - now) / 60000);
    throw httpError(423, `Too many failed attempts. Try again in ${mins} minute(s)`);
  }
  if (!user || !(await user.matchPassword(password))) {
    if (user) {
      const lockExpired = !!user.lockUntil; // a lock that already ended starts a fresh count
      const fails = (lockExpired ? 0 : user.failedLogins || 0) + 1;
      let update;
      if (fails >= MAX_FAILS) update = { $set: { failedLogins: 0, lockUntil: new Date(now.getTime() + LOCK_MS) } };
      else if (lockExpired) update = { $set: { failedLogins: fails }, $unset: { lockUntil: 1 } };
      else update = { $set: { failedLogins: fails } };
      await User.updateOne({ _id: user._id }, update);
      await audit(req, fails >= MAX_FAILS ? 'auth.locked' : 'auth.login_failed', 'User', user._id, `Failed login for ${identifier}`, user);
    }
    throw httpError(401, 'Incorrect email/Student ID or password');
  }
  if (!user.active) throw httpError(403, 'This account has been disabled. Contact the library');
  if (user.emailVerified === false) return res.status(403).json({ message: 'Please verify your email address first', needsVerification: true, email: user.email });
  if (user.failedLogins || user.lockUntil) await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0 }, $unset: { lockUntil: 1 } });
  await audit(req, 'auth.login', 'User', user._id, 'Logged in', user);
  res.json({ token: sign(user), user });
}));

// GET /api/auth/me
router.get('/me', protect, (req, res) => res.json({ user: req.user }));

// PUT /api/auth/me  (update own profile / password). Changing the password signs out all other devices.
router.put('/me', protect, wrap(async (req, res) => {
  const { name, department, batch, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (name !== undefined) { if (!str(name)) throw httpError(400, 'Name cannot be empty'); user.name = str(name); }
  if (department !== undefined) user.department = str(department);
  if (batch !== undefined) user.batch = str(batch);
  let changed = false;
  if (newPassword) {
    if (!currentPassword || !(await user.matchPassword(currentPassword))) throw httpError(400, 'Current password is incorrect');
    const problem = passwordProblem(newPassword);
    if (problem) throw httpError(400, problem);
    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    changed = true;
  }
  await user.save();
  if (changed) await audit(req, 'auth.password_changed', 'User', user._id, 'Password changed');
  res.json({ user, ...(changed ? { token: sign(user) } : {}) });
}));

// POST /api/auth/logout-all  - invalidates every token issued so far, keeps this device signed in
router.post('/logout-all', protect, wrap(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } }, { new: true });
  await audit(req, 'auth.logout_all', 'User', user._id, 'Signed out of all devices');
  res.json({ token: sign(user), message: 'Signed out of all other devices' });
}));

// POST /api/auth/verify-email   { email, code }  - confirms the email and signs the student in
router.post('/verify-email', wrap(async (req, res) => {
  const email = str(req.body.email).toLowerCase(), code = str(req.body.code);
  const user = await User.findOne({ email }).select('+emailCode');
  if (!user || user.emailVerified !== false || !(await checkCode(user, 'emailCode', code))) throw httpError(400, 'Invalid or expired code');
  await User.updateOne({ _id: user._id }, { $set: { emailVerified: true }, $unset: { emailCode: 1 } });
  await audit(req, 'auth.email_verified', 'User', user._id, 'Email verified', user);
  const fresh = await User.findById(user._id);
  res.json({ token: sign(fresh), user: fresh });
}));

// POST /api/auth/resend-verification   { email }  - same answer whether or not the account exists
router.post('/resend-verification', wrap(async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email).toLowerCase() }).select('+emailCode');
  if (user && user.emailVerified === false && user.active && !tooSoon(user, 'emailCode')) await sendVerification(user, await issueCode(user, 'emailCode'));
  res.json({ message: 'If this account needs verification, a new code was sent' });
}));

// POST /api/auth/forgot-password   { email }  - emails a reset code. Same answer whether or not the account exists
router.post('/forgot-password', wrap(async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email).toLowerCase() }).select('+resetCode');
  if (user && user.active && !tooSoon(user, 'resetCode')) {
    await sendReset(user, await issueCode(user, 'resetCode'));
    await audit(req, 'auth.reset_requested', 'User', user._id, 'Password reset code sent', user);
  }
  res.json({ message: 'If this email is registered, a reset code was sent' });
}));

// POST /api/auth/reset-password   { email, code, newPassword }  - signs the user out everywhere and clears any lock
router.post('/reset-password', wrap(async (req, res) => {
  const email = str(req.body.email).toLowerCase(), code = str(req.body.code), newPassword = req.body.newPassword;
  const problem = passwordProblem(newPassword);
  if (problem) throw httpError(400, problem);
  const user = await User.findOne({ email }).select('+resetCode +password');
  if (!user || !user.active || !(await checkCode(user, 'resetCode', code))) throw httpError(400, 'Invalid or expired code');
  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.failedLogins = 0; user.lockUntil = undefined;
  user.emailVerified = true; // the code proves the person owns this email
  user.resetCode = undefined;
  await user.save();
  await audit(req, 'auth.password_reset', 'User', user._id, 'Password reset with email code', user);
  res.json({ message: 'Password updated. You can log in now' });
}));

module.exports = router;
