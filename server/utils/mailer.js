// Sends email through SMTP (nodemailer). Without SMTP settings it prints the email in the server console
// so you can still demo codes locally. In tests the emails are collected in `outbox`.
const outbox = [];
let transport;
const configured = () => !!process.env.SMTP_HOST;

function getTransport() {
  if (!transport) {
    const nodemailer = require('nodemailer');
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

// Never throws: a mail problem must not break the real action.
async function sendMail({ to, subject, text }) {
  if (process.env.NODE_ENV === 'test') { outbox.push({ to, subject, text }); return { sent: false, test: true }; }
  if (!configured()) { console.log(`\n[mail - SMTP not set, shown here instead]\nTo: ${to}\nSubject: ${subject}\n${text}\n`); return { sent: false, dev: true }; }
  try {
    await getTransport().sendMail({ from: process.env.MAIL_FROM || 'DIU Library <no-reply@diu-library.test>', to, subject, text });
    return { sent: true };
  } catch (e) { console.error('Mail failed:', e.message); return { sent: false, error: e.message }; }
}

// Email verification is on when SMTP is set, unless REQUIRE_EMAIL_VERIFICATION says otherwise
const verificationRequired = () => (process.env.REQUIRE_EMAIL_VERIFICATION ? process.env.REQUIRE_EMAIL_VERIFICATION === 'true' : configured());

module.exports = { sendMail, outbox, configured, verificationRequired };
