const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['owner', 'manager', 'waiter', 'kitchen', 'customer'],
      default: 'customer',
    },
    isVerified: { type: Boolean, default: true },
    otpHash: String,
    otpExpiresAt: Date,
    otpAttempts: { type: Number, default: 0 },
    otpLastSentAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
