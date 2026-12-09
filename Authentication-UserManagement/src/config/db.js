const dns = require('node:dns');
const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is missing in .env');
  if (uri.includes('<db_username>') || uri.includes('<db_password>') || uri.includes('<cluster-host>')) {
    throw new Error('MONGODB_URI still contains placeholders; set the real Atlas connection string in .env');
  }

  // Atlas mongodb+srv connections require DNS SRV lookups. Some Windows/network
  // DNS resolvers refuse these requests. Allow alternate resolvers to be set
  // through MONGODB_DNS_SERVERS (comma-separated).
  const dnsServers = (process.env.MONGODB_DNS_SERVERS || '8.8.8.8,1.1.1.1')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean);

  if (dnsServers.length) {
    try {
      dns.setServers(dnsServers);
    } catch (error) {
      console.warn('Could not configure alternate DNS servers:', error.message);
    }
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || 15000),
    connectTimeoutMS: Number(process.env.MONGODB_CONNECT_TIMEOUT_MS || 15000)
  });

  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;
