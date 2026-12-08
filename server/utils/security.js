// Small, dependency-free security helpers.

// Removes MongoDB operator keys ("$ne", "a.b") from user input to block NoSQL injection
const clean = (v) => {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) { if (k.startsWith('$') || k.includes('.')) continue; out[k] = clean(val); }
    return out;
  }
  return v;
};
exports.sanitize = (req, res, next) => {
  if (req.body) req.body = clean(req.body);
  if (req.query) { const q = clean({ ...req.query }); for (const k of Object.keys(req.query)) delete req.query[k]; Object.assign(req.query, q); }
  if (req.params) req.params = clean(req.params);
  next();
};

exports.headers = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.removeHeader('X-Powered-By');
  next();
};

// In-memory rate limiter (per IP). Fine for one server instance.
exports.rateLimit = ({ windowMs, max, message = 'Too many requests. Please try again later' }) => {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(req.ip, h); }
    if (++h.n > max) { res.setHeader('Retry-After', Math.ceil((h.reset - now) / 1000)); return res.status(429).json({ message }); }
    next();
  };
};

// At least 8 characters with a letter and a number
exports.passwordProblem = (p) => {
  if (typeof p !== 'string' || p.length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Password must contain at least one letter and one number';
  return null;
};
