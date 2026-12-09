const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    cat: { type: String, enum: ['P', 'W', 'F', 'A', 'L', 'G'], required: true },
    v: { type: [[mongoose.Schema.Types.Mixed]], required: true },
    img: { type: String, default: '' },
    desc: { type: String, default: '' },
    stock: { type: Number, required: true, min: 0, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
