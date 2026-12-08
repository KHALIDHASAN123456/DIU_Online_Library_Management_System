const router = require('express').Router();
const Notification = require('../models/Notification');
const { runReminders } = require('../utils/reminders');
const { protect } = require('../middleware/auth');
const { wrap } = require('../utils/http');

// GET /api/notifications/my
router.get('/my', protect, wrap(async (req, res) => {
  // The background job normally creates reminders; this is a harmless backup (reminders are never duplicated)
  if (req.user.role === 'student') await runReminders({ student: req.user._id });
  const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  res.json({ notifications, unread: notifications.filter((n) => !n.read).length });
}));

router.put('/read-all', protect, wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read' });
}));

router.put('/:id/read', protect, wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
  res.json({ message: 'Marked as read' });
}));

module.exports = router;
