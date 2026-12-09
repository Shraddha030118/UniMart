require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');

(async () => {
  try {
    if (!process.env.MONGODB_URI || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw new Error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD in .env');
    if (process.env.ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters');
    await mongoose.connect(process.env.MONGODB_URI);
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const existing = await User.findOne({ email }).select('+password');
    if (existing) {
      if (existing.role !== 'admin') throw new Error('ADMIN_EMAIL is already used by a non-admin account');
      console.log(`Admin account already exists: ${email}`);
    } else {
      const password = await bcrypt.hash(process.env.ADMIN_PASSWORD, Number(process.env.BCRYPT_SALT_ROUNDS || 12));
      await User.create({ name: process.env.ADMIN_NAME || 'UniMart Administrator', email, password, role: 'admin' });
      console.log(`Admin account created: ${email}`);
    }
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
