const express = require('express');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Setting = require('../models/Setting');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const NEXT_STATUS = {
  Pending: 'Confirmed',
  Confirmed: 'Ready',
  Ready: 'Delivered'
};

router.get('/', requireAuth, async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { uid: req.user.email };
    const orders = await Order.find(filter).sort({ t: 1 }).lean();
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load orders' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const { items: rawItems, payMode, txn } = req.body || {};
    if (!Array.isArray(rawItems) || !rawItems.length) {
      return res.status(400).json({ error: 'Your cart is empty' });
    }
    if (payMode !== 'Online' && payMode !== 'Cash') {
      return res.status(400).json({ error: 'Please select a payment mode' });
    }

    const cleanTxn = payMode === 'Online' ? String(txn || '').trim() : '-';
    if (payMode === 'Online') {
      const qrSetting = await Setting.findOne({ key: 'adminPaymentQR' }).lean();
      if (!qrSetting || !qrSetting.value) {
        return res.status(400).json({ error: 'Admin QR is not available yet. Please choose Cash on Collection.' });
      }
      if (!cleanTxn) {
        return res.status(400).json({ error: 'Please enter the UPI transaction ID after payment' });
      }
    }

    const pids = rawItems.map(i => Number(i.pid));
    const products = await Product.find({ id: { $in: pids } });
    const productMap = new Map(products.map(p => [p.id, p]));

    const orderItems = [];
    let total = 0;

    for (const raw of rawItems) {
      const p = productMap.get(Number(raw.pid));
      if (!p) {
        return res.status(400).json({ error: 'A product in your cart is no longer available' });
      }
      const vi = Number(raw.vi) || 0;
      const qty = Math.max(1, Number(raw.qty) || 1);
      const variant = p.v[vi];
      if (!variant) {
        return res.status(400).json({ error: `Invalid variant for ${p.name}` });
      }
      if (p.stock < qty) {
        return res.status(400).json({ error: 'Stock changed - please update your cart' });
      }
      orderItems.push({
        pid: p.id,
        n: p.name,
        l: String(variant[0]),
        p: Number(variant[1]),
        q: qty
      });
      total += Number(variant[1]) * qty;
    }

    // Decrement stock
    for (const item of orderItems) {
      const p = productMap.get(item.pid);
      p.stock = Math.max(0, p.stock - item.q);
      await p.save();
    }

    const existingOrders = await Order.find({}, { id: 1, _id: 0 }).lean();
    let maxNum = 1000;
    for (const o of existingOrders) {
      const m = /^ORD(\d+)$/.exec(o.id || '');
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    const id = 'ORD' + String(maxNum + 1);

    const order = await Order.create({
      id,
      uid: req.user.email,
      name: req.user.name,
      usn: req.user.usn || '',
      items: orderItems,
      total,
      pay: payMode === 'Online' ? 'Online Payment' : 'Cash on Collection',
      txn: cleanTxn,
      status: 'Pending',
      t: Date.now()
    });

    await Cart.findOneAndUpdate(
      { email: req.user.email },
      { $set: { items: [] } },
      { upsert: true }
    );

    const updatedProducts = await Product.find().sort({ id: 1 }).lean();
    res.status(201).json({ order, products: updatedProducts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to place order', details: err.message });
  }
});

router.patch('/:id/advance', requireAuth, requireAdmin, async (req, res) => {
  try {
    const order = await Order.findOne({ id: req.params.id });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const next = NEXT_STATUS[order.status];
    if (!next) {
      return res.status(400).json({ error: 'Order cannot be advanced further' });
    }
    order.status = next;
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

router.patch('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const order = await Order.findOne({ id: req.params.id });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (req.user.role !== 'admin' && order.uid !== req.user.email) {
      return res.status(403).json({ error: 'Not authorized to cancel this order' });
    }
    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      return res.status(400).json({ error: 'Order cannot be cancelled' });
    }

    for (const item of order.items) {
      await Product.findOneAndUpdate(
        { id: item.pid },
        { $inc: { stock: item.q } }
      );
    }

    order.status = 'Cancelled';
    await order.save();

    const updatedProducts = await Product.find().sort({ id: 1 }).lean();
    res.json({ order, products: updatedProducts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

module.exports = router;
