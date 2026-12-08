// Wrap async route handlers so errors go to the error middleware
exports.wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
// Create an error with an HTTP status
exports.httpError = (status, message) => Object.assign(new Error(message), { status });
exports.escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
