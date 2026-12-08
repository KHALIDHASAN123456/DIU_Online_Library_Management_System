exports.notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.originalUrl}` });

exports.errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0];
    message = field === 'isbn' ? 'A book with this ISBN already exists'
      : field === 'email' ? 'This email is already registered'
      : field === 'studentId' ? 'This Student ID is already registered'
      : field === 'name' ? 'This name already exists' : 'Duplicate record';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid ID or value';
  }
  if (status === 500) console.error(err);
  res.status(status).json({ message });
};
