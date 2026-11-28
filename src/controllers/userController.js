const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const httpError = require('../utils/httpError');
const { cleanString } = require('../utils/validators');

const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = {};
  if (req.query.role && ['student', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const q = cleanString(req.query.q);
  if (q) filter.$or = [
    { name: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } },
    { usn: { $regex: q, $options: 'i' } }, { phone: { $regex: q, $options: 'i' } }
  ];
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter)
  ]);
  res.json({ success: true, users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  res.json({ success: true, user });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found');
  if (user.role === 'admin') throw httpError(403, 'Administrator accounts cannot be modified through user management');
  const updates = {};
  if (req.body.name !== undefined) {
    updates.name = cleanString(req.body.name);
    if (updates.name.length < 2 || updates.name.length > 80) throw httpError(400, 'Name must contain 2–80 characters');
  }
  if (req.body.phone !== undefined) {
    updates.phone = cleanString(req.body.phone);
    if (!/^[0-9]{10}$/.test(updates.phone)) throw httpError(400, 'Phone number must contain exactly 10 digits');
  }
  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== 'boolean') throw httpError(400, 'isActive must be true or false');
    if (user._id.equals(req.user._id) && req.body.isActive === false) throw httpError(400, 'You cannot deactivate your own account');
    updates.isActive = req.body.isActive;
  }
  Object.assign(user, updates);
  await user.save();
  res.json({ success: true, message: 'User updated', user });
});

module.exports = { listUsers, getUser, updateUser };
