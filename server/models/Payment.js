const mongoose = require('mongoose');

// One online payment attempt for one fine. pending -> processing -> success | failed
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'BorrowTransaction', required: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ['bkash', 'nagad', 'card'], required: true },
  status: { type: String, enum: ['pending', 'processing', 'success', 'failed'], default: 'pending' },
  gateway: { type: String, default: 'sandbox' },
  trxId: { type: String },
  payerRef: { type: String },   // masked wallet number or last 4 card digits - never the full number
  failReason: { type: String },
  paidAt: { type: Date },
}, { timestamps: true });

// Only one open payment per fine
schema.index({ transaction: 1 }, { unique: true, partialFilterExpression: { status: { $in: ['pending', 'processing'] } } });

module.exports = mongoose.model('Payment', schema);
