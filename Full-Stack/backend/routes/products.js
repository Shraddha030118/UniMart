const express = require('express');
const Product = require('../models/Product');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ id: 1 }).lean();
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id, name, cat, v, img, desc, stock } = req.body || {};
    if (!name || stock === undefined || stock === null || stock === '') {
      return res.status(400).json({ error: 'Name and stock are required' });
    }

    const numericId = Number(id) || Date.now();
    const product = await Product.create({
      id: numericId,
      name: String(name).trim(),
      cat: cat || 'P',
      v: Array.isArray(v) && v.length ? v : [['1 pc', 0]],
      img: String(img || '').trim(),
      desc: String(desc || name).trim(),
      stock: Math.max(0, Number(stock) || 0)
    });

    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, cat, v, img, desc, stock } = req.body || {};
    const product = await Product.findOne({ id });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    if (name !== undefined) product.name = String(name).trim();
    if (cat !== undefined) product.cat = cat;
    if (Array.isArray(v) && v.length) product.v = v;
    if (img !== undefined) product.img = String(img).trim();
    if (desc !== undefined) product.desc = String(desc).trim();
    if (stock !== undefined) product.stock = Math.max(0, Number(stock) || 0);

    await product.save();
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await Product.findOneAndDelete({ id });
    if (!deleted) return res.status(404).json({ error: 'Product not found' });
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;
