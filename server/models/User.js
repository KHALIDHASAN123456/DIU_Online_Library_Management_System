const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// One-time email code (verification or password reset). Only a hash is stored.
const codeSchema = new mongoose.Schema({ hash: String, expires: Date, sentAt: Date, attempts: { type: Number, default: 0 } }, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Full name is required'], trim: true },
  studentId: { type: String, trim: true, unique: true, sparse: true },
  email: { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'] },
  department: { type: String, trim: true, default: '' },
  batch: { type: String, trim: true, default: '' },
  password: { type: String, required: [true, 'Password is required'], minlength: [6, 'Password must be at least 6 characters'], select: false },
  role: { type: String, enum: ['student', 'librarian', 'admin'], default: 'student' },
  active: { type: Boolean, default: true },
  failedLogins: { type: Number, default: 0 },
  lockUntil: { type: Date },
  tokenVersion: { type: Number, default: 0 }, // bump to sign the user out of every device
  emailVerified: { type: Boolean, default: true }, // self-registered students start as false when verification is on
  emailCode: { type: codeSchema, select: false },
  resetCode: { type: codeSchema, select: false },
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function (plain) { return bcrypt.compare(plain, this.password); };

userSchema.set('toJSON', { transform: (doc, ret) => { delete ret.password; delete ret.__v; delete ret.failedLogins; delete ret.lockUntil; delete ret.tokenVersion; delete ret.emailCode; delete ret.resetCode; return ret; } });

module.exports = mongoose.model('User', userSchema);
