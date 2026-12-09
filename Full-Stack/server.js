require('dotenv').config();
const path = require('path');
const os = require('node:os');
const dns = require('node:dns');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const { seedDatabase } = require('./backend/seed');
const authRoutes = require('./backend/routes/auth');
const productRoutes = require('./backend/routes/products');
const cartRoutes = require('./backend/routes/cart');
const orderRoutes = require('./backend/routes/orders');
const settingsRoutes = require('./backend/routes/settings');
const uploadRoutes = require('./backend/routes/upload');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = (process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/unimart').trim();
if (!process.env.VERCEL && MONGODB_URI.startsWith('mongodb+srv://')) {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

app.use(cors());
app.use(express.json({ limit: '10mb' }));

let dbReadyPromise = null;
function connectDB() {
  if (!dbReadyPromise || mongoose.connection.readyState === 0) {
    dbReadyPromise = (async () => {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      console.log('Connected to MongoDB');
      await seedDatabase();
      console.log('Database seed check complete');
    })().catch((err) => {
      console.error('MongoDB connection error:', err.message);
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({ error: 'Database connection failed', details: err.message });
  }
});

app.get('/api/health', (req, res) => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    ok: mongoose.connection.readyState === 1,
    db: states[mongoose.connection.readyState] || 'unknown'
  });
});

app.use('/api', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/upload', uploadRoutes);

app.use(express.static(path.join(__dirname)));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

async function start() {
  try {
    await connectDB();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Uni Mart server running at http://localhost:${PORT}`);
      const nets = os.networkInterfaces();
      for (const addrs of Object.values(nets)) {
        for (const net of addrs || []) {
          if (net.family === 'IPv4' && !net.internal) {
            console.log(`Mobile / LAN access: http://${net.address}:${PORT}`);
          }
        }
      }
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  start();
}

module.exports = app;
