const AppError = require('../utils/AppError');

const INFRA_ERROR_MAP = {
  ECONNREFUSED: [503, 'Unable to connect to the database server. Check DATABASE_URL or DB_HOST/DB_PORT in environment variables.'],
  ENOTFOUND: [503, 'Database host could not be resolved. Check DATABASE_URL / DB_HOST in environment variables.'],
  EAI_AGAIN: [503, 'Temporary DNS lookup failure for database host.'],
  ENETUNREACH: [503, 'Database network is unreachable (IPv6-only host on IPv4 serverless). Use the Supabase Session or Transaction Pooler URI instead of Direct Connection.'],
  EHOSTUNREACH: [503, 'Database host is unreachable. Use the Supabase Session or Transaction Pooler URI.'],
  ETIMEDOUT: [503, 'Timed out connecting to the database. Check your Supabase Pooler URI, firewall, and SSL settings.'],
  PROTOCOL_CONNECTION_LOST: [503, 'Database connection was closed unexpectedly. Please retry.'],
  ECONNRESET: [503, 'Database connection was reset. Verify SSL/TLS settings and try again.'],
  ER_ACCESS_DENIED_ERROR: [503, 'Database authentication failed. Check database username and password.'],
  ER_DBACCESS_DENIED_ERROR: [503, 'Database user does not have access to the configured database.'],
  ER_BAD_DB_ERROR: [503, 'Configured database does not exist. Check DB_NAME in environment variables.'],
  ER_NO_SUCH_TABLE: [503, 'Database tables are not initialized. Run the SQL seed script or database migration.'],
  ER_SECURE_TRANSPORT_REQUIRED: [503, 'Cloud database requires SSL/TLS. Set DB_SSL=true in environment variables.'],
  HANDSHAKE_SSL_ERROR: [503, 'SSL/TLS handshake failed with the database server.'],
  DEPTH_ZERO_SELF_SIGNED_CERT: [503, 'Self-signed database certificate rejected. Set DB_SSL_REJECT_UNAUTHORIZED=false if trusted.'],
  SELF_SIGNED_CERT_IN_CHAIN: [503, 'Database certificate chain rejected. Set DB_SSL_REJECT_UNAUTHORIZED=false if trusted.'],
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: [503, 'Unable to verify database TLS certificate. Set DB_SSL_REJECT_UNAUTHORIZED=false if trusted.'],
  ER_DUP_ENTRY: [409, 'A record with this unique identifier already exists.'],
  ER_NO_REFERENCED_ROW_2: [400, 'Referenced record does not exist.'],
  ER_NO_REFERENCED_ROW: [400, 'Referenced record does not exist.'],
  // PostgreSQL / Supabase SQLSTATE codes
  '28P01': [503, 'Supabase/PostgreSQL password authentication failed. Check DATABASE_URL or DB_PASSWORD.'],
  '28000': [503, 'Supabase/PostgreSQL authorization failed. Check your connection URI and database user.'],
  '3D000': [503, 'Configured PostgreSQL database does not exist. Check DATABASE_URL.'],
  '42P01': [503, 'Database tables are missing in Supabase. Run backend/db/supabase_postgres_seed.sql in Supabase SQL Editor.'],
  '08001': [503, 'Unable to establish connection to PostgreSQL/Supabase. Check DATABASE_URL (use Session/Transaction Pooler URI).'],
  '08006': [503, 'PostgreSQL/Supabase connection failed. Check pooler URI and SSL settings.'],
  '57P01': [503, 'Database connection terminated by server. Please retry.'],
  '23505': [409, 'A record with this unique identifier already exists.'],
  '23503': [400, 'Referenced record does not exist.']
};

function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload in request body' });
  }

  if (err.isOperational) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
      ...(err.code ? { code: err.code } : {})
    });
  }

  const mapped = INFRA_ERROR_MAP[err.code];
  if (mapped) {
    console.error(`Infrastructure Error (${err.code}):`, err.message);
    return res.status(mapped[0]).json({
      error: mapped[1],
      code: err.code
    });
  }

  const msg = String(err.message || '');
  if (/ssl|tls|secure transport/i.test(msg)) {
    console.error('Database TLS Error:', msg);
    return res.status(503).json({
      error: 'Database SSL/TLS connection error. Check DB_SSL and DB_SSL_REJECT_UNAUTHORIZED in environment variables.',
      code: err.code || 'DB_SSL_ERROR'
    });
  }

  console.error('Unhandled Server Error:', err);
  return res.status(500).json({
    error: 'An unexpected server error occurred. Please try again.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
