require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/error');
const { sanitize, headers, rateLimit } = require('./utils/security');
const { ROOT: UPLOAD_ROOT } = require('./utils/uploads');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.set('trust proxy', 1);
app.use(headers);
app.use(express.json({ limit: '1mb' }));
app.use(sanitize);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
// Uploaded book covers (read-only, images only). File names are random, so they can be cached for a week.
app.use('/uploads', (req, res, next) => { res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); next(); },
  express.static(UPLOAD_ROOT, { index: false, dotfiles: 'deny', maxAge: '7d', setHeaders: (res) => res.setHeader('Content-Security-Policy', "default-src 'none'") }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: Number(process.env.AUTH_RATE_MAX) || 60, message: 'Too many attempts. Please wait a few minutes' }), require('./routes/auth'));
app.use('/api/books', require('./routes/books'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/users', require('./routes/users'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/fines', require('./routes/fines'));
app.use('/api/payments', rateLimit({ windowMs: 15 * 60 * 1000, max: Number(process.env.AUTH_RATE_MAX) || 60 }), require('./routes/payments'));
app.use('/api/reservations', require('./routes/reservations'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api', notFound);
app.use(errorHandler);

module.exports = app;
