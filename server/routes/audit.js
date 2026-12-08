const router = require('express').Router();
const AuditLog = require('../models/AuditLog');
const { protect, authorize } = require('../middleware/auth');
const { wrap, escapeRegex } = require('../utils/http');

// GET /api/audit?q=&action=&page=   (admin)
router.get('/', protect, authorize('admin'), wrap(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1), limit = 30;
  const filter = {};
  if (req.query.action) filter.action = new RegExp(`^${escapeRegex(String(req.query.action))}`);
  if (req.query.q && req.query.q.trim()) { const rx = new RegExp(escapeRegex(req.query.q.trim()), 'i'); filter.$or = [{ actorName: rx }, { details: rx }, { action: rx }]; }
  const [logs, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditLog.countDocuments(filter)]);
  res.json({ logs, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
}));

module.exports = router;
