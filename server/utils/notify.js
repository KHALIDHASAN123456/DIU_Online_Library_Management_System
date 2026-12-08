const Notification = require('../models/Notification');
module.exports = (user, type, message, key) =>
  Notification.create({ user, type, message, ...(key ? { key } : {}) }).catch((e) => { if (e.code !== 11000) console.error('Notify failed:', e.message); });
