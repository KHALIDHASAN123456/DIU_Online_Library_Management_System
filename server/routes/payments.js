const router = require('express').Router();
const Payment = require('../models/Payment');
const Tx = require('../models/Transaction');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { UNPAID } = require('../utils/fine');
const { METHODS, charge, mode } = require('../utils/gateway');
const notify = require('../utils/notify');
const audit = require('../utils/audit');
const { sendMail } = require('../utils/mailer');

const student = [protect, authorize('student')];
const staff = [protect, authorize('librarian', 'admin')];
const LABEL = { bkash: 'bKash', nagad: 'Nagad', card: 'card' };

// GET /api/payments/my   (student)
router.get('/my', student, wrap(async (req, res) => {
  const payments = await Payment.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(50)
    .populate({ path: 'transaction', select: 'book', populate: { path: 'book', select: 'title' } });
  res.json({ payments, sandbox: mode() === 'sandbox' });
}));

// GET /api/payments   (staff)
router.get('/', staff, wrap(async (req, res) => {
  const payments = await Payment.find().sort({ createdAt: -1 }).limit(200).populate('student', 'name studentId')
    .populate({ path: 'transaction', select: 'book', populate: { path: 'book', select: 'title' } });
  res.json({ payments });
}));

// POST /api/payments/initiate   { fineId, method }   (student) - starts a payment for one of their own unpaid fines
router.post('/initiate', student, wrap(async (req, res) => {
  const { fineId, method } = req.body || {};
  if (!METHODS.includes(method)) throw httpError(400, 'Choose bKash, Nagad or card');
  const tx = await Tx.findOne({ _id: fineId, student: req.user._id, ...UNPAID });
  if (!tx) throw httpError(404, 'No unpaid fine found for this record');
  await Payment.updateMany({ transaction: tx._id, status: 'pending' }, { status: 'failed', failReason: 'Replaced by a new attempt' });
  const payment = await Payment.create({ student: req.user._id, transaction: tx._id, amount: tx.fineAmount, method, gateway: mode() })
    .catch((e) => { if (e.code === 11000) throw httpError(409, 'A payment for this fine is already being processed'); throw e; });
  res.status(201).json({ payment, sandbox: mode() === 'sandbox' });
}));

// POST /api/payments/:id/confirm   { payerNumber, otp } or { cardNumber, expiry, cvv }   (student)
router.post('/:id/confirm', student, wrap(async (req, res) => {
  // Claim the payment so a double click cannot charge twice
  const payment = await Payment.findOneAndUpdate({ _id: req.params.id, student: req.user._id, status: 'pending' }, { status: 'processing' }, { new: true });
  if (!payment) throw httpError(400, 'This payment is no longer open. Start a new one');

  let result;
  try { result = await charge(payment.method, req.body); }
  catch (e) { await Payment.updateOne({ _id: payment._id }, { status: 'pending' }); throw e; } // typing mistake: let them retry
  if (!result.ok) {
    await Payment.updateOne({ _id: payment._id }, result.retry ? { status: 'pending' } : { status: 'failed', failReason: result.reason });
    throw httpError(402, result.reason);
  }

  const now = new Date();
  const tx = await Tx.findOneAndUpdate({ _id: payment.transaction, ...UNPAID },
    { fineStatus: 'paid', finePaidAt: now, finePaidBy: req.user._id, paymentMethod: payment.method, paymentRef: result.trxId }, { new: true }).populate('book', 'title');
  if (!tx) {
    await Payment.updateOne({ _id: payment._id }, { status: 'failed', failReason: 'Fine was already settled' });
    throw httpError(409, 'This fine was already settled. You were not charged');
  }
  await Payment.updateOne({ _id: payment._id }, { status: 'success', trxId: result.trxId, payerRef: result.payerRef, paidAt: now });
  await notify(req.user._id, 'fine', `Your online payment of Tk ${tx.fineAmount} for "${tx.book?.title}" was received (${LABEL[payment.method]}, ref ${result.trxId}).`);
  await sendMail({ to: req.user.email, subject: 'Library fine payment receipt', text: `Hello ${req.user.name},\n\nWe received Tk ${tx.fineAmount} for "${tx.book?.title}" by ${LABEL[payment.method]}.\nReference: ${result.trxId}\nDate: ${now.toLocaleString('en-GB')}\n\nDIU Library` });
  await audit(req, 'fine.pay_online', 'Transaction', tx._id, `Tk ${tx.fineAmount} via ${payment.method}, ref ${result.trxId}`);
  res.json({ message: `Payment of Tk ${tx.fineAmount} successful`, trxId: result.trxId, payment: await Payment.findById(payment._id) });
}));

// DELETE /api/payments/:id   (student) - cancel an open payment
router.delete('/:id', student, wrap(async (req, res) => {
  const p = await Payment.findOneAndUpdate({ _id: req.params.id, student: req.user._id, status: 'pending' }, { status: 'failed', failReason: 'Cancelled by student' });
  if (!p) throw httpError(400, 'This payment is no longer open');
  res.json({ message: 'Payment cancelled' });
}));

module.exports = router;
