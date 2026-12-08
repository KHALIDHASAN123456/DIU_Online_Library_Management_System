const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  borrowDays: { type: Number, default: 14, min: [1, 'Borrowing period must be at least 1 day'] },
  maxBooks: { type: Number, default: 3, min: [1, 'Borrowing limit must be at least 1'] },
  finePerDay: { type: Number, default: 5, min: [0, 'Fine cannot be negative'] },
  maxRenewals: { type: Number, default: 2, min: [0, 'Renewals cannot be negative'] },
  renewDays: { type: Number, default: 7, min: [1, 'Renewal period must be at least 1 day'] },
  holdDays: { type: Number, default: 2, min: [1, 'Hold period must be at least 1 day'] },
  blockOnUnpaidFines: { type: Boolean, default: true },
}, { timestamps: true });

// There is only one settings record
schema.statics.get = async function () {
  let doc = await this.findOne();
  if (!doc) doc = await this.create({});
  return doc;
};

module.exports = mongoose.model('FineSetting', schema);
