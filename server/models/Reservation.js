const mongoose = require('mongoose');

// waiting -> ready (a copy is held for the student) -> fulfilled (issued) | expired | cancelled
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  status: { type: String, enum: ['waiting', 'ready', 'fulfilled', 'cancelled', 'expired'], default: 'waiting' },
  readyAt: { type: Date },
  expiresAt: { type: Date },
}, { timestamps: true });

// One active reservation per student per book
schema.index({ student: 1, book: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['waiting', 'ready'] } } });
schema.index({ book: 1, status: 1, createdAt: 1 });

module.exports = mongoose.model('Reservation', schema);
