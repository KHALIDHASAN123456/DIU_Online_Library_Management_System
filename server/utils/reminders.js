// "Due soon" and "overdue" reminders (in-app notification + email), one per loan, never duplicated.
const Tx = require('../models/Transaction');
const Notification = require('../models/Notification');
const { sendMail } = require('./mailer');

const DAY = 86400000;
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

// Runs for every student, or only one student when `student` (an id) is given
async function runReminders({ student, now = new Date() } = {}) {
  const filter = { status: 'issued', dueDate: { $lte: new Date(now.getTime() + 2 * DAY) } };
  if (student) filter.student = student;
  const loans = await Tx.find(filter).populate('student', 'name email active').populate('book', 'title');
  let created = 0;
  for (const t of loans) {
    if (!t.book || !t.student || !t.student.active) continue;
    const late = t.dueDate < now;
    const key = `${late ? 'overdue' : 'due'}-${t._id}`, type = late ? 'overdue' : 'due';
    const message = late
      ? `"${t.book.title}" is overdue (was due ${fmt(t.dueDate)}). Please return it. Fines apply every day.`
      : `"${t.book.title}" is due on ${fmt(t.dueDate)}.`;
    const r = await Notification.updateOne({ user: t.student._id, key }, { $setOnInsert: { user: t.student._id, key, type, message } }, { upsert: true });
    if (r.upsertedCount) {
      created++;
      await sendMail({ to: t.student.email, subject: late ? 'Library book overdue' : 'Library book due soon', text: `Hello ${t.student.name},\n\n${message}\n\nDIU Library` });
    }
  }
  return created;
}

module.exports = { runReminders };
