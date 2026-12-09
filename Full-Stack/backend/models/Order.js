const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    pid: { type: Number, required: true },
    n: { type: String, required: true },
    l: { type: String, required: true },
    p: { type: Number, required: true },
    q: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    uid: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    usn: { type: String, default: '' },
    items: { type: [orderItemSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    pay: { type: String, enum: ['Online Payment', 'Cash on Collection'], required: true },
    txn: { type: String, default: '-' },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Ready', 'Delivered', 'Cancelled'],
      default: 'Pending'
    },
    t: { type: Number, default: () => Date.now() }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
