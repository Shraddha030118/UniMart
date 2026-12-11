const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Order = require('../models/Order');
const Otp = require('../models/Otp');
const { sendOtpEmail } = require('../mailer');
const { signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

async function verifyAndConsumeOtp(email, purpose, rawOtp) {
  const code = String(rawOtp || '').trim();
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, status: 400, error: 'Enter the 6-digit OTP sent to your email' };
  }
  const record = await Otp.findOne({ email, purpose });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    return { ok: false, status: 400, error: 'OTP expired or not requested. Please request a new OTP.' };
  }
  if (record.attempts >= 5) {
    return { ok: false, status: 429, error: 'Too many invalid OTP attempts. Please request a new OTP.' };
  }
  const matches = await bcrypt.compare(code, record.otpHash);
  if (!matches) {
    record.attempts += 1;
    await record.save();
    return { ok: false, status: 400, error: 'Invalid OTP' };
  }
  await Otp.deleteOne({ _id: record._id });
  return { ok: true };
}

router.post('/auth/send-otp', async (req, res) => {
  try {
    const { email, purpose } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Enter a valid email' });
    }
    if (purpose !== 'signup' && purpose !== 'reset') {
      return res.status(400).json({ error: 'Invalid OTP purpose' });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (purpose === 'signup' && existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    if (purpose === 'reset' && !existing) {
      return res.status(404).json({ error: 'No such account' });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await Otp.findOneAndUpdate(
      { email: cleanEmail, purpose },
      { $set: { otpHash, attempts: 0, expiresAt } },
      { upsert: true, new: true }
    );

    await sendOtpEmail(cleanEmail, otp, purpose);
    res.json({ message: 'OTP sent to your email' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to send OTP' });
  }
});

router.post('/auth/signup', async (req, res) => {
  try {
    const { name, usn, phone, email, pw, otp } = req.body || {};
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

    const otpCheck = await verifyAndConsumeOtp(cleanEmail, 'signup', otp);
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ error: otpCheck.error });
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
    const { email, pw, otp } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({ error: 'No such account' });
    }
    if (!pw || String(pw).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const otpCheck = await verifyAndConsumeOtp(cleanEmail, 'reset', otp);
    if (!otpCheck.ok) {
      return res.status(otpCheck.status).json({ error: otpCheck.error });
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
