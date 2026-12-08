const router = require('express').Router();
const Setting = require('../models/Setting');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const audit = require('../utils/audit');

// GET /api/settings  (public - shown on About page)
router.get('/', wrap(async (req, res) => res.json({ settings: await Setting.get() })));

// PUT /api/settings  (admin)
router.put('/', protect, authorize('admin'), wrap(async (req, res) => {
  const { borrowDays, maxBooks, finePerDay, maxRenewals, renewDays, holdDays, blockOnUnpaidFines } = req.body;
  const b = Number(borrowDays), m = Number(maxBooks), f = Number(finePerDay);
  if (!Number.isInteger(b) || b < 1) throw httpError(400, 'Borrowing period must be a whole number of days (1 or more)');
  if (!Number.isInteger(m) || m < 1) throw httpError(400, 'Borrowing limit must be a whole number (1 or more)');
  if (isNaN(f) || f < 0) throw httpError(400, 'Fine per day must be 0 or more');
  const s = await Setting.get();
  const mr = maxRenewals === undefined ? s.maxRenewals : Number(maxRenewals);
  const rd = renewDays === undefined ? s.renewDays : Number(renewDays);
  const hd = holdDays === undefined ? s.holdDays : Number(holdDays);
  if (!Number.isInteger(mr) || mr < 0) throw httpError(400, 'Maximum renewals must be a whole number (0 or more)');
  if (!Number.isInteger(rd) || rd < 1) throw httpError(400, 'Renewal period must be a whole number of days (1 or more)');
  if (!Number.isInteger(hd) || hd < 1) throw httpError(400, 'Hold period must be a whole number of days (1 or more)');
  const before = s.toObject();
  Object.assign(s, { borrowDays: b, maxBooks: m, finePerDay: f, maxRenewals: mr, renewDays: rd, holdDays: hd, blockOnUnpaidFines: blockOnUnpaidFines === undefined ? s.blockOnUnpaidFines : !!blockOnUnpaidFines });
  await s.save();
  await audit(req, 'settings.update', 'Setting', s._id, ['borrowDays','maxBooks','finePerDay','maxRenewals','renewDays','holdDays','blockOnUnpaidFines'].filter((k) => before[k] !== s[k]).map((k) => `${k}: ${before[k]} -> ${s[k]}`).join('; ') || 'No change');
  res.json({ settings: s });
}));

module.exports = router;
