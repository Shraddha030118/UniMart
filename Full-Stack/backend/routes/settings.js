const express = require('express');
const Setting = require('../models/Setting');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/qr', async (req, res) => {
  try {
    const doc = await Setting.findOne({ key: 'adminPaymentQR' }).lean();
    res.json({ adminPaymentQR: doc ? doc.value : null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load payment QR' });
  }
});

router.put('/qr', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { adminPaymentQR } = req.body || {};
    if (!adminPaymentQR || typeof adminPaymentQR !== 'string') {
      return res.status(400).json({ error: 'Invalid QR image data' });
    }
    await Setting.findOneAndUpdate(
      { key: 'adminPaymentQR' },
      { $set: { value: adminPaymentQR } },
      { upsert: true }
    );
    res.json({ adminPaymentQR });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save payment QR' });
  }
});

router.delete('/qr', requireAuth, requireAdmin, async (req, res) => {
  try {
    await Setting.findOneAndUpdate(
      { key: 'adminPaymentQR' },
      { $set: { value: null } },
      { upsert: true }
    );
    res.json({ adminPaymentQR: null });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove payment QR' });
  }
});

module.exports = router;
