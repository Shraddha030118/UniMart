const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');

const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw httpError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(header.slice(7), process.env.JWT_SECRET, {
      issuer: process.env.JWT_ISSUER || 'unimart-api',
      audience: process.env.JWT_AUDIENCE || 'unimart-client'
    });
  } catch (_error) { throw httpError(401, 'Invalid or expired token'); }
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw httpError(401, 'Account is unavailable');
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) {
    throw httpError(401, 'Password changed. Please log in again');
  }
  req.user = user;
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(httpError(403, 'You do not have permission to perform this action'));
  next();
};
module.exports = { protect, authorize };
