const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    usn: { type: String, default: '', trim: true, uppercase: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    avatar: { type: String, default: '' },
    photo: { type: String, default: '' }
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function () {
  return {
    name: this.name,
    usn: this.usn,
    phone: this.phone,
    email: this.email,
    role: this.role,
    avatar: this.avatar,
    photo: this.photo
  };
};

module.exports = mongoose.model('User', userSchema);
