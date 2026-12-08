// Payment gateway for bKash, Nagad and card.
// PAYMENT_MODE=sandbox (default) simulates the gateways: no real money moves. This is what the demo uses.
// A live bKash/Nagad/card integration needs merchant credentials from the provider; add it in charge() below.
const crypto = require('crypto');
const { httpError } = require('./http');

const METHODS = ['bkash', 'nagad', 'card'];
const SANDBOX_OTP = '123456';
const DECLINED_TEST_CARD = '4000000000000002';
const mode = () => process.env.PAYMENT_MODE || 'sandbox';

const luhn = (n) => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
const trx = (p) => p + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString('hex').toUpperCase();

// Returns { ok: true, trxId, payerRef } or { ok: false, retry, reason }.
// Throws a 400 for badly typed details (the payment stays open so the student can fix them).
async function charge(method, input = {}) {
  if (mode() !== 'sandbox') throw httpError(501, 'Live payment gateway is not configured on this server');
  if (method === 'bkash' || method === 'nagad') {
    const number = String(input.payerNumber || '').replace(/[\s-]/g, '');
    if (!/^01[3-9]\d{8}$/.test(number)) throw httpError(400, `Enter a valid ${method === 'bkash' ? 'bKash' : 'Nagad'} number (11 digits, starts with 01)`);
    if (!/^\d{6}$/.test(String(input.otp || ''))) throw httpError(400, 'Enter the 6-digit OTP');
    if (String(input.otp) !== SANDBOX_OTP) return { ok: false, retry: true, reason: 'Wrong OTP. Please try again' };
    return { ok: true, trxId: trx(method === 'bkash' ? 'BK' : 'NG'), payerRef: `${number.slice(0, 3)}****${number.slice(-3)}` };
  }
  if (method === 'card') {
    const num = String(input.cardNumber || '').replace(/[\s-]/g, '');
    if (!/^\d{13,19}$/.test(num) || !luhn(num)) throw httpError(400, 'Enter a valid card number');
    const m = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.exec(String(input.expiry || '').trim());
    if (!m) throw httpError(400, 'Enter the expiry date as MM/YY');
    const now = new Date();
    if (+m[2] + 2000 < now.getFullYear() || (+m[2] + 2000 === now.getFullYear() && +m[1] < now.getMonth() + 1)) throw httpError(400, 'This card has expired');
    if (!/^\d{3,4}$/.test(String(input.cvv || ''))) throw httpError(400, 'Enter the 3 or 4 digit security code');
    if (num === DECLINED_TEST_CARD) return { ok: false, retry: false, reason: 'Card declined by the bank' };
    return { ok: true, trxId: trx('CD'), payerRef: `Card ending ${num.slice(-4)}` };
  }
  throw httpError(400, 'Choose bKash, Nagad or card');
}

module.exports = { METHODS, charge, SANDBOX_OTP, DECLINED_TEST_CARD, mode };
