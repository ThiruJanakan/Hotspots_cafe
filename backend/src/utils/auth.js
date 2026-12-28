const crypto = require('crypto');
const AppError = require('./AppError');

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError(
        500,
        'Server JWT_SECRET is missing or too short (minimum 16 characters) in environment variables.',
        null,
        'JWT_SECRET_MISSING'
      );
    }
    return 'mr_shakers_dev_fallback_secret_key_2026';
  }
  return secret;
};

function assertAuthConfig() {
  return getSecret();
}

const base64UrlEncode = (input) => {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(JSON.stringify(input), 'utf8');
  return buffer
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
};

const base64UrlDecode = (str) => {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
};

const parseDurationSeconds = (durationStr = '12h') => {
  if (typeof durationStr === 'number') return durationStr;
  const match = String(durationStr).trim().match(/^(\d+)([smhd])$/i);
  if (!match) return 12 * 3600;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return value * (multipliers[unit] || 3600);
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  return false;
}

function signToken(payload, expiresIn = process.env.JWT_EXPIRES_IN || '12h') {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + parseDurationSeconds(expiresIn);
  const header = { alg: 'HS256', typ: 'JWT' };
  const body = { ...payload, iat: now, exp };

  const headerEncoded = base64UrlEncode(header);
  const bodyEncoded = base64UrlEncode(body);
  const data = `${headerEncoded}.${bodyEncoded}`;

  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(data)
    .digest();

  return `${data}.${base64UrlEncode(signature)}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    throw new Error('Missing token');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerEncoded, bodyEncoded, signatureEncoded] = parts;
  const data = `${headerEncoded}.${bodyEncoded}`;

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', getSecret()).update(data).digest()
  );

  const actualBuf = Buffer.from(signatureEncoded, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    throw new Error('Invalid token signature');
  }

  const header = JSON.parse(base64UrlDecode(headerEncoded));
  if (header.alg !== 'HS256') {
    throw new Error('Unsupported token algorithm');
  }

  const payload = JSON.parse(base64UrlDecode(bodyEncoded));
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === 'number' && payload.exp < now) {
    throw new Error('Token expired');
  }

  return payload;
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  assertAuthConfig
};
