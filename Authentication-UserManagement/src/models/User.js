const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  usn: { type: String, trim: true, uppercase: true, sparse: true, unique: true, minlength: 3, maxlength: 30 },
  phone: { type: String, trim: true, match: /^[0-9]{10}$/ },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student', immutable: true },
  isActive: { type: Boolean, default: true },
  passwordChangedAt: Date,
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false }
}, { timestamps: true, versionKey: false });

userSchema.index({ role: 1, isActive: 1 });
userSchema.set('toJSON', { transform(_doc, ret) { delete ret.password; delete ret.passwordResetTokenHash; delete ret.passwordResetExpires; return ret; } });
module.exports = mongoose.model('User', userSchema);
