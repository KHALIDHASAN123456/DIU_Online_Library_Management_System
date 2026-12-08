const mongoose = require('mongoose');
const { isLocalCover } = require('../utils/uploads');

const bookSchema = new mongoose.Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  author: { type: String, required: [true, 'Author is required'], trim: true },
  isbn: { type: String, required: [true, 'ISBN is required'], unique: true, trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required'] },
  publisher: { type: String, trim: true, default: '' },
  publicationYear: { type: Number, min: [1000, 'Invalid publication year'], max: [new Date().getFullYear() + 1, 'Invalid publication year'] },
  description: { type: String, default: '' },
  // Either a web link (http/https) or a file uploaded to this server (/uploads/covers/...)
  coverImage: { type: String, default: '', trim: true, validate: { validator: (v) => !v || /^https?:\/\/\S+$/i.test(v) || isLocalCover(v), message: 'Cover must be a web link starting with http(s):// or an uploaded image' } },
  totalCopies: { type: Number, required: [true, 'Total copies is required'], min: [1, 'At least 1 copy is required'], validate: { validator: Number.isInteger, message: 'Copies must be a whole number' } },
  availableCopies: { type: Number, required: true, min: [0, 'Available copies cannot be negative'] },
  location: { type: String, default: 'General Shelf' },
  status: { type: String, enum: ['Available', 'Unavailable', 'Archived'], default: 'Available' },
}, { timestamps: true });

// Keep status and copies consistent
bookSchema.pre('validate', function () {
  if (this.availableCopies > this.totalCopies) this.invalidate('availableCopies', 'Available copies cannot exceed total copies');
  if (this.status !== 'Archived') this.status = this.availableCopies > 0 ? 'Available' : 'Unavailable';
});

// Recalculate status after atomic copy updates
bookSchema.statics.syncStatus = function (id) {
  return this.updateOne({ _id: id }, [{ $set: { status: { $cond: [
    { $eq: ['$status', 'Archived'] }, 'Archived',
    { $cond: [{ $gt: ['$availableCopies', 0] }, 'Available', 'Unavailable'] }] } } }]);
};

module.exports = mongoose.model('Book', bookSchema);
