const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { cleanString, validateRegistration, EMAIL } = require('../utils/validators');
const { sendPasswordResetEmail } = require('../services/emailService');

const publicUser = (user) => ({ id: user._id, name: user.name, usn: user.usn || '', phone: user.phone || '', email: user.email, role: user.role, isActive: user.isActive });
function issueToken(user) {
  return jwt.sign({ role: user.role }, process.env.JWT_SECRET, {
    subject: user._id.toString(), expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    issuer: process.env.JWT_ISSUER || 'unimart-api', audience: process.env.JWT_AUDIENCE || 'unimart-client'
  });
}

const register = asyncHandler(async (req, res) => {
  const validationError = validateRegistration(req.body);
  if (validationError) throw httpError(400, validationError);
  const email = cleanString(req.body.email).toLowerCase();
  const usn = cleanString(req.body.usn).toUpperCase();
  if (await User.exists({ $or: [{ email }, { usn }] })) throw httpError(409, 'An account with this email or USN already exists');
  const password = await bcrypt.hash(req.body.password, Number(process.env.BCRYPT_SALT_ROUNDS || 12));
  const user = await User.create({ name: cleanString(req.body.name), usn, phone: cleanString(req.body.phone), email, password, role: 'student' });
  const token = issueToken(user);
  res.status(201).json({ success: true, message: 'Registration successful', token, user: publicUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const email = cleanString(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!EMAIL.test(email) || !password) throw httpError(400, 'Enter a valid email and password');
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) throw httpError(401, 'Invalid email or password');
  if (!user.isActive) throw httpError(403, 'Your account has been deactivated. Contact the administrator');
  res.json({ success: true, message: 'Login successful', token: issueToken(user), user: publicUser(user) });
});

const me = asyncHandler(async (req, res) => res.json({ success: true, user: publicUser(req.user) }));

const updateMe = asyncHandler(async (req, res) => {
  const allowed = ['name', 'usn', 'phone'];
  const updates = {};
  for (const key of allowed) if (req.body[key] !== undefined) updates[key] = cleanString(req.body[key]);
  if (updates.name !== undefined && (updates.name.length < 2 || updates.name.length > 80)) throw httpError(400, 'Name must contain 2–80 characters');
  if (updates.usn !== undefined) {
    updates.usn = updates.usn.toUpperCase();
    if (updates.usn.length < 3 || updates.usn.length > 30) throw httpError(400, 'Enter a valid USN');
    if (await User.exists({ usn: updates.usn, _id: { $ne: req.user._id } })) throw httpError(409, 'USN is already registered');
  }
  if (updates.phone !== undefined && !/^[0-9]{10}$/.test(updates.phone)) throw httpError(400, 'Phone number must contain exactly 10 digits');
  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });
  res.json({ success: true, message: 'Profile updated', user: publicUser(user) });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 72) throw httpError(400, 'Provide your current password and a new password of 8–72 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(currentPassword, user.password))) throw httpError(400, 'Current password is incorrect');
  user.password = await bcrypt.hash(newPassword, Number(process.env.BCRYPT_SALT_ROUNDS || 12));
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = undefined; user.passwordResetExpires = undefined;
  await user.save();
  res.json({ success: true, message: 'Password changed. Please log in again.' });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const email = cleanString(req.body.email).toLowerCase();
  if (!EMAIL.test(email)) throw httpError(400, 'Enter a valid email address');
  const user = await User.findOne({ email, isActive: true }).select('+passwordResetTokenHash +passwordResetExpires');
  // Same response whether the account exists or not, to avoid account enumeration.
  if (!user) return res.json({ success: true, message: 'If an active account exists, password reset instructions will be sent.' });
  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.passwordResetExpires = new Date(Date.now() + Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES || 15) * 60 * 1000);
  await user.save({ validateBeforeSave: false });
  const base = process.env.FRONTEND_RESET_URL || 'http://localhost:5500/reset-password';
  const resetUrl = `${base}?token=${rawToken}&email=${encodeURIComponent(email)}`;
  try {
    const sent = await sendPasswordResetEmail(email, resetUrl);
    const response = { success: true, message: 'If an active account exists, password reset instructions will be sent.' };
    if (!sent && process.env.NODE_ENV !== 'production') response.developmentResetUrl = resetUrl;
    res.json(response);
  } catch (error) {
    user.passwordResetTokenHash = undefined; user.passwordResetExpires = undefined; await user.save({ validateBeforeSave: false });
    throw error;
  }
});

const resetPassword = asyncHandler(async (req, res) => {
  const email = cleanString(req.body.email).toLowerCase();
  const token = cleanString(req.body.token);
  const password = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
  if (!EMAIL.test(email) || token.length < 20 || password.length < 8 || password.length > 72) throw httpError(400, 'Invalid reset details or password length');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ email, passwordResetTokenHash: tokenHash, passwordResetExpires: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetExpires');
  if (!user) throw httpError(400, 'Password reset link is invalid or expired');
  user.password = await bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS || 12));
  user.passwordChangedAt = new Date(); user.passwordResetTokenHash = undefined; user.passwordResetExpires = undefined;
  await user.save();
  res.json({ success: true, message: 'Password reset successful. Please log in.' });
});

module.exports = { register, login, me, updateMe, changePassword, forgotPassword, resetPassword };
