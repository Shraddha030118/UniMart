const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const app = express();

const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5500').split(',').map(x => x.trim());
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin(origin, callback) { if (!origin || origins.includes('*') || origins.includes(origin)) return callback(null, true); return callback(new Error('Origin is not allowed by CORS')); }, credentials: false }));
app.use(compression());
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));
app.get('/', (_req, res) => res.json({
  success: true,
  message: 'UniMart API is running',
  health: '/api/health'
}));
app.get('/api/health', (_req, res) => res.json({ success: true, message: 'UniMart API is running' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use((_req, res) => res.status(404).json({ success: false, message: 'API endpoint not found' }));
app.use((error, _req, res, _next) => {
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'Email or USN is already registered' });
  if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: Object.values(error.errors).map(e => e.message).join(', ') });
  if (error.message === 'Origin is not allowed by CORS') return res.status(403).json({ success: false, message: error.message });
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ success: false, message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message });
});
module.exports = app;
