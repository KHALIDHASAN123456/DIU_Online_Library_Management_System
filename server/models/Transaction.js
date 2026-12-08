const mongoose = require('mongoose');

const txSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  issueDate: { type: Date, default: Date.now },
  dueDate: { type: Date, required: true },
  returnDate: { type: Date },
  status: { type: String, enum: ['issued', 'returned'], default: 'issued' },
  fineAmount: { type: Number, default: 0 },
  fineStatus: { type: String, enum: ['none', 'unpaid', 'paid', 'waived'], default: 'none' },
  finePaidAt: { type: Date },
  finePaidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  paymentMethod: { type: String, enum: ['cash', 'bkash', 'nagad', 'card'] },
  paymentRef: { type: String },
  renewCount: { type: Number, default: 0 },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  returnedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

// A student cannot hold two active copies of the same book (enforced by the database)
txSchema.index({ student: 1, book: 1 }, { unique: true, partialFilterExpression: { status: 'issued' } });

// Indexes for the staff lists (filter by status, newest first) and for date-range reports
txSchema.index({ status: 1, issueDate: -1 });
txSchema.index({ status: 1, returnDate: -1 });
txSchema.index({ status: 1, dueDate: 1 });
txSchema.index({ student: 1 });
txSchema.index({ book: 1 });

module.exports = mongoose.model('BorrowTransaction', txSchema);
