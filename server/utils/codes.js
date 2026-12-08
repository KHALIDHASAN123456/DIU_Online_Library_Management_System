// One-time 6-digit codes for email verification and password reset.
// Only a keyed hash of the code is stored; codes expire after 15 minutes and allow 5 wrong tries.
const crypto = require('crypto');
const User = require('../models/User');

const TTL = 15 * 60 * 1000, MAX_TRIES = 5, COOLDOWN = 60 * 1000;
const hash = (userId, code) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${userId}:${code}`).digest('hex');

// true if a code for this field was sent less than a minute ago
const tooSoon = (user, field) => !!(user[field]?.sentAt && Date.now() - new Date(user[field].sentAt) < COOLDOWN);

async function issueCode(user, field) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const now = new Date();
  await User.updateOne({ _id: user._id }, { $set: { [field]: { hash: hash(user._id, code), expires: new Date(now.getTime() + TTL), sentAt: now, attempts: 0 } } });
  return code;
}

// user must be loaded with select('+field')
async function checkCode(user, field, code) {
  const c = user[field];
  if (!c || !c.hash || !/^\d{6}$/.test(String(code)) || c.expires < new Date() || (c.attempts || 0) >= MAX_TRIES) return false;
  const a = Buffer.from(hash(user._id, code)), b = Buffer.from(c.hash);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  await User.updateOne({ _id: user._id }, { $inc: { [`${field}.attempts`]: 1 } });
  return false;
}

module.exports = { issueCode, checkCode, tooSoon };
