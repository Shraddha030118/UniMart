const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Order = require('../models/Order');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/auth/signup', async (req, res) => {
  try {
    const { name, usn, phone, email, pw } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanUsn = String(usn || '').trim().toUpperCase();
    const cleanPhone = String(phone || '').trim();

    if (!cleanName || !cleanUsn || !cleanEmail || !pw) {
      return res.status(400).json({ error: 'Please fill all fields' });
    }
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Enter a 10 digit phone number' });
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid email' });
    }
    if (String(pw).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const exists = await User.findOne({ email: cleanEmail });
    if (exists) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(pw, 10);
    const user = await User.create({
      name: cleanName,
      usn: cleanUsn,
      phone: cleanPhone,
      email: cleanEmail,
      passwordHash,
      role: 'student'
    });

    const token = signToken(user);
    res.status(201).json({ token, user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create account' });
  }
});

router.post('/auth/signin', async (req, res) => {
  try {
    const { email, pw } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !pw) {
      return res.status(400).json({ error: 'Enter email and password' });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(String(pw), user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);
    res.json({ token, user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ error: 'Sign in failed' });
  }
});

router.post('/auth/reset-password', async (req, res) => {
  try {
    const { email, pw } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ error: 'No such account' });
    }
    if (!pw || String(pw).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    user.passwordHash = await bcrypt.hash(String(pw), 10);
    await user.save();
    res.json({ message: 'Password updated' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password' });
  }
});

router.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

router.put('/users/profile', requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const isStudent = user.role !== 'admin';
    const { name, usn, phone, avatar, photo, currentPassword, newPassword } = req.body || {};

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ error: 'Name cannot be empty' });
    }

    if (isStudent) {
      const cleanUsn = String(usn || '').trim().toUpperCase();
      const cleanPhone = String(phone || '').trim();
      if (!cleanUsn) return res.status(400).json({ error: 'USN cannot be empty' });
      if (!/^[0-9]{10}$/.test(cleanPhone)) {
        return res.status(400).json({ error: 'Enter a 10 digit phone number' });
      }
      user.usn = cleanUsn;
      user.phone = cleanPhone;
    }

    if (currentPassword || newPassword) {
      const ok = await bcrypt.compare(String(currentPassword || ''), user.passwordHash);
      if (!ok) return res.status(400).json({ error: 'Current password is incorrect' });
      if (!newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters' });
      }
      user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }

    user.name = cleanName;
    user.avatar = String(avatar || '');
    user.photo = String(photo || '');
    await user.save();

    await Order.updateMany(
      { uid: user.email },
      { $set: { name: user.name, usn: user.usn || '' } }
    );

    res.json({ user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

module.exports = router;
