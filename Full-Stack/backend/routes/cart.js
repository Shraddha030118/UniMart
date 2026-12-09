const express = require('express');
const Cart = require('../models/Cart');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const doc = await Cart.findOne({ email: req.user.email }).lean();
    res.json({ items: doc ? doc.items : [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load cart' });
  }
});

router.put('/', requireAuth, async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const doc = await Cart.findOneAndUpdate(
      { email: req.user.email },
      { $set: { items } },
      { upsert: true, new: true }
    ).lean();
    res.json({ items: doc.items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save cart' });
  }
});

module.exports = router;
