const fs = require('fs');
const path = require('path');

// Uploaded files live here. Set UPLOAD_DIR to use another folder (for example a mounted disk).
const ROOT = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'));
const COVER_DIR = path.join(ROOT, 'covers');
const COVER_URL = '/uploads/covers/';
const MAX_COVER_BYTES = 1024 * 1024; // 1 MB

// The real file type is read from the first bytes of the file, never from the file name or the browser's claim
function sniff(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  return null;
}

// Only our own generated names are accepted, so a stored value can never point outside the covers folder
const LOCAL_COVER = /^\/uploads\/covers\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/;
const isLocalCover = (url) => typeof url === 'string' && LOCAL_COVER.test(url);

// Deletes an uploaded cover file (ignored for web links, and when the file is already gone)
async function removeCover(url) {
  if (!isLocalCover(url)) return;
  await fs.promises.unlink(path.join(COVER_DIR, path.basename(url))).catch(() => {});
}

module.exports = { ROOT, COVER_DIR, COVER_URL, MAX_COVER_BYTES, sniff, isLocalCover, removeCover };
