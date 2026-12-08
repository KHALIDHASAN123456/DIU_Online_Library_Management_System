const router = require('express').Router();
const Tx = require('../models/Transaction');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { pageOf, txSearch, pageInfo } = require('../utils/search');
const { UNPAID, decorate } = require('../utils/fine');
const Setting = require('../models/Setting');
const notify = require('../utils/notify');
const audit = require('../utils/audit');

const staff = [protect, authorize('librarian', 'admin')];
const FINED = { status: 'returned', fineAmount: { $gt: 0 } };
const pop = (q) => q.populate('student', 'name studentId email').populate('book', 'title');

// GET /api/fines/my   (student)
router.get('/my', protect, wrap(async (req, res) => {
  const { finePerDay } = await Setting.get();
  const list = await pop(Tx.find({ student: req.user._id, ...FINED }).sort({ returnDate: -1 }));
  const fines = list.map((t) => decorate(t, finePerDay));
  const active = (await pop(Tx.find({ student: req.user._id, status: 'issued', dueDate: { $lt: new Date() } }))).map((t) => decorate(t, finePerDay));
  res.json({ fines, accruing: active, totalUnpaid: fines.filter((f) => f.fineStatus === 'unpaid').reduce((a, f) => a + f.fineAmount, 0), accruingTotal: active.reduce((a, f) => a + f.fine, 0) });
}));

// GET /api/fines?status=unpaid|paid|all&q=&page=&limit=   (staff)
// Search and pagination run in MongoDB. totalUnpaid covers every matching unpaid fine, not just the current page.
router.get('/', staff, wrap(async (req, res) => {
  const filter = req.query.status === 'paid' ? { ...FINED, fineStatus: 'paid' } : req.query.status === 'all' ? FINED : UNPAID;
  const search = await txSearch(req.query.q);
  const where = search ? { $and: [filter, search] } : filter;
  const { page, limit, skip } = pageOf(req.query);
  const { finePerDay } = await Setting.get();

  const [list, total, owed] = await Promise.all([
    pop(Tx.find(where).sort({ returnDate: -1, _id: -1 }).skip(skip).limit(limit)),
    Tx.countDocuments(where),
    Tx.aggregate([{ $match: { $and: [where, UNPAID] } }, { $group: { _id: null, total: { $sum: '$fineAmount' } } }]),
  ]);
  res.json({ fines: list.map((t) => decorate(t, finePerDay)), totalUnpaid: owed[0]?.total || 0, ...pageInfo(total, page, limit) });
}));

// POST /api/fines/:id/pay   (staff) - records a cash payment at the desk
router.post('/:id/pay', staff, wrap(async (req, res) => {
  const now = new Date();
  const tx = await Tx.findOneAndUpdate({ _id: req.params.id, ...UNPAID }, { fineStatus: 'paid', finePaidAt: now, finePaidBy: req.user._id, paymentMethod: 'cash' }, { new: true }).populate('book', 'title');
  if (!tx) throw httpError(400, 'No unpaid fine found for this record (it may already be paid)');
  await notify(tx.student, 'fine', `Your fine of Tk ${tx.fineAmount} for "${tx.book?.title}" was received. Thank you.`);
  await audit(req, 'fine.pay', 'Transaction', tx._id, `Tk ${tx.fineAmount} collected`);
  res.json({ message: `Payment of Tk ${tx.fineAmount} recorded`, transaction: tx });
}));

// POST /api/fines/:id/waive   (admin only)
router.post('/:id/waive', protect, authorize('admin'), wrap(async (req, res) => {
  const reason = String(req.body?.reason || '').trim();
  if (reason.length < 3) throw httpError(400, 'Enter a reason for waiving this fine');
  const tx = await Tx.findOneAndUpdate({ _id: req.params.id, ...UNPAID }, { fineStatus: 'waived', finePaidAt: new Date(), finePaidBy: req.user._id }, { new: true }).populate('book', 'title');
  if (!tx) throw httpError(400, 'No unpaid fine found for this record');
  await notify(tx.student, 'fine', `Your fine of Tk ${tx.fineAmount} for "${tx.book?.title}" was waived.`);
  await audit(req, 'fine.waive', 'Transaction', tx._id, `Tk ${tx.fineAmount} waived: ${reason}`);
  res.json({ message: 'Fine waived', transaction: tx });
}));

module.exports = router;
