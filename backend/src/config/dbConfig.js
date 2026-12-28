const path = require('path');
const AppError = require('../utils/AppError');

const isDeployedOnVercel = () =>
  Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'development';

if (!isDeployedOnVercel()) {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '']);

function getPostgresConnectionString() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  ).trim();
}

/**
 * Determine active SQL client dialect: 'postgres' (Supabase/Postgres) or 'mysql'.
 */
function getDbClient() {
  const explicit = String(process.env.DB_CLIENT || '').trim().toLowerCase();
  if (explicit === 'postgres' || explicit === 'postgresql' || explicit === 'pg') {
    return 'postgres';
  }
  if (explicit === 'mysql') {
    return 'mysql';
  }

  if (getPostgresConnectionString()) {
    return 'postgres';
  }

  const host = String(process.env.DB_HOST || '').toLowerCase();
  const port = Number(process.env.DB_PORT);
  if (host.includes('supabase') || port === 5432 || port === 6543) {
    return 'postgres';
  }

  return 'mysql';
}

/**
 * Verify that serverless deployments on Vercel have a reachable cloud database configured.
 */
function assertVercelDatabaseConfigured() {
  if (!isDeployedOnVercel()) return;

  const client = getDbClient();
  const connStr = getPostgresConnectionString();

  if (client === 'postgres' && connStr) {
    let parsedHost = '';
    try {
      parsedHost = new URL(connStr).hostname.toLowerCase();
    } catch {
      throw new AppError(
        503,
        'Invalid DATABASE_URL / POSTGRES_URL connection string in Vercel Environment Variables.',
        null,
        'DB_NOT_CONFIGURED'
      );
    }
    if (LOCAL_HOSTS.has(parsedHost)) {
      throw new AppError(
        503,
        'DATABASE_URL points to localhost on Vercel. Use your Supabase Connection Pooler URI.',
        null,
        'DB_NOT_CONFIGURED'
      );
    }
    return;
  }

  const host = String(process.env.DB_HOST || '').trim().toLowerCase();
  if (LOCAL_HOSTS.has(host)) {
    throw new AppError(
      503,
      'Database is not configured on Vercel. Add DATABASE_URL (Supabase Session/Transaction Pooler URI) in Vercel Environment Variables.',
      null,
      'DB_NOT_CONFIGURED'
    );
  }
}

/**
 * Build PostgreSQL pool configuration from DATABASE_URL/POSTGRES_URL or discrete DB_* vars.
 */
function buildPostgresConfig() {
  const connStr = getPostgresConnectionString();
  const defaultLimit = process.env.VERCEL ? 5 : 10;
  const rejectUnauthorized =
    String(process.env.DB_SSL_REJECT_UNAUTHORIZED || '').toLowerCase() === 'true';

  if (connStr) {
    const parsed = new URL(connStr);
    const isLocal = LOCAL_HOSTS.has(parsed.hostname.toLowerCase());
    const sslDisabled = String(process.env.DB_SSL || '').toLowerCase() === 'false';

    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 5432,
      user: decodeURIComponent(parsed.username || 'postgres'),
      password: decodeURIComponent(parsed.password || ''),
      database: parsed.pathname.replace(/^\//, '') || 'postgres',
      ssl: isLocal || sslDisabled ? false : { rejectUnauthorized },
      max: Number(process.env.DB_POOL_LIMIT) || defaultLimit,
      connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS) || 4500,
      idleTimeoutMillis: 30000
    };
  }

  const host = process.env.DB_HOST || 'localhost';
  const isLocal = LOCAL_HOSTS.has(host.toLowerCase());
  const sslDisabled = String(process.env.DB_SSL || '').toLowerCase() === 'false';

  return {
    host,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'postgres',
    ssl: isLocal || sslDisabled ? false : { rejectUnauthorized },
    max: Number(process.env.DB_POOL_LIMIT) || defaultLimit,
    connectionTimeoutMillis: Number(process.env.DB_CONNECT_TIMEOUT_MS) || 4500,
    idleTimeoutMillis: 30000
  };
}

/**
 * Build mysql2 connection / pool options from environment variables.
 */
function buildDbConfig({ pooled = true } = {}) {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const defaultLimit = process.env.VERCEL ? 5 : 10;

  const config = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mr_shakers',
    connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT_MS) || 5000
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

module.exports = {
  getDbClient,
  getPostgresConnectionString,
  buildDbConfig,
  buildPostgresConfig,
  assertVercelDatabaseConfigured
};
