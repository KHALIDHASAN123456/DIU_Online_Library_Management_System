const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Checks the JWT token and loads the user
exports.protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Please log in to continue' });
    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || !user.active || (decoded.tv || 0) !== (user.tokenVersion || 0)) return res.status(401).json({ message: 'Session is no longer valid. Please log in again' });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ message: 'Session expired. Please log in again' });
  }
};

// Role-based access control
exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have permission to do this' });
