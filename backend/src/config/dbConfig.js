const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Build mysql2 connection / pool options from environment variables,
 * including optional TLS configuration required by hosted MySQL providers.
 */
function buildDbConfig({ pooled = true } = {}) {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const defaultLimit = process.env.VERCEL ? 5 : 10;

  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mr_shakers'
  };

  if (sslEnabled) {
    config.ssl = {
      rejectUnauthorized:
        String(process.env.DB_SSL_REJECT_UNAUTHORIZED || '').toLowerCase() !== 'false'
    };
  }

  if (pooled) {
    config.waitForConnections = true;
    config.connectionLimit = Number(process.env.DB_POOL_LIMIT) || defaultLimit;
    config.queueLimit = 0;
  }

  return config;
}

module.exports = { buildDbConfig };
