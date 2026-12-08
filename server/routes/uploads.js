const router = require('express').Router();
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { protect, authorize } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/http');
const { rateLimit } = require('../utils/security');
const { COVER_DIR, COVER_URL, MAX_COVER_BYTES, sniff } = require('../utils/uploads');

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

// Reads the request body as raw bytes (no extra package needed). Anything over 1 MB is stopped here.
const rawBody = express.raw({ type: () => true, limit: MAX_COVER_BYTES });
const readBody = (req, res, next) => rawBody(req, res, (err) => {
  if (err && err.type === 'entity.too.large') return next(httpError(413, 'The image is too large. Maximum size is 1 MB'));
  next(err);
});

// POST /api/uploads/cover   (librarian, admin)
// Send the image file itself as the request body with Content-Type image/jpeg, image/png or image/webp.
// Response: { url: '/uploads/covers/<random>.jpg' }  - save this value as the book's coverImage.
router.post('/cover', rateLimit({ windowMs: 10 * 60 * 1000, max: 60 }), protect, authorize('librarian', 'admin'), readBody, wrap(async (req, res) => {
  const declared = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED.includes(declared)) throw httpError(415, 'Only JPG, PNG or WebP images are allowed');
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw httpError(400, 'No image was received');
  const real = sniff(req.body);
  if (!real) throw httpError(400, 'This file is not a valid JPG, PNG or WebP image');
  if (real.mime !== declared) throw httpError(400, 'The file content does not match its type');

  await fs.promises.mkdir(COVER_DIR, { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${real.ext}`; // random name: no user input reaches the file system
  await fs.promises.writeFile(path.join(COVER_DIR, name), req.body, { flag: 'wx' });
  res.status(201).json({ url: COVER_URL + name });
}));

module.exports = router;
