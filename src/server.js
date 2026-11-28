require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const PORT = Number(process.env.PORT || 5000);

(async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
    await connectDB();
    const server = app.listen(PORT, () => console.log(`UniMart API listening on port ${PORT}`));
    const shutdown = (signal) => { console.log(`${signal} received; closing server`); server.close(() => process.exit(0)); };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) { console.error('Unable to start UniMart API:', error.message); process.exit(1); }
})();
