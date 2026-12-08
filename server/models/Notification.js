const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['issue', 'return', 'due', 'overdue', 'info', 'renew', 'reservation', 'fine'], default: 'info' },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  key: { type: String }, // used to avoid duplicate reminders
}, { timestamps: true });

schema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: 'string' } } });

module.exports = mongoose.model('Notification', schema);
