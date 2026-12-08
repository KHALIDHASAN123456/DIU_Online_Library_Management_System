// Background jobs. They start with the server and run on a timer, so nobody has to open a page.
//   hold expiry : every HOLD_JOB_MINUTES (default 5)      - expires uncollected holds and offers the copy to the next student
//   reminders   : every REMINDER_JOB_MINUTES (default 60) - due soon / overdue notifications and emails
// Set ENABLE_JOBS=false to turn them off. Runs are skipped if the previous run is still going.
const { runReminders } = require('./reminders');
const { expireHolds, promote } = require('./reservations');

const timers = [];
const busy = {};

async function holdExpiry() {
  const books = await expireHolds();
  for (const id of books) await promote(id);
  return books.length;
}

async function guarded(name, fn) {
  if (busy[name]) return;
  busy[name] = true;
  try { const n = await fn(); if (n) console.log(`[job:${name}] handled ${n}`); }
  catch (e) { console.error(`[job:${name}] failed:`, e.message); }
  finally { busy[name] = false; }
}

function start() {
  if (process.env.ENABLE_JOBS === 'false') { console.log('Background jobs are off (ENABLE_JOBS=false)'); return; }
  const every = (name, minutes, fn) => {
    const ms = Math.max(Number(minutes) || 0, 1) * 60000;
    setTimeout(() => guarded(name, fn), 10000).unref();
    timers.push(setInterval(() => guarded(name, fn), ms));
  };
  every('hold-expiry', process.env.HOLD_JOB_MINUTES || 5, holdExpiry);
  every('reminders', process.env.REMINDER_JOB_MINUTES || 60, () => runReminders());
  console.log('Background jobs started (hold expiry, due-date reminders)');
}

const stop = () => { while (timers.length) clearInterval(timers.pop()); };

module.exports = { start, stop, holdExpiry };
