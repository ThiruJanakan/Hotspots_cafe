const AppError = require('./AppError');

const round2 = (num) => Math.round(num * 100) / 100;

const todayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

function requirePositiveInt(value, fieldName = 'id') {
  if (value === undefined || value === null || value === '') {
    throw new AppError(400, `${fieldName} is required`, { field: fieldName });
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, `${fieldName} must be a positive whole number`, { field: fieldName });
  }
  return num;
}

function requireNonEmptyString(value, fieldName, { min = 1, max = 255 } = {}) {
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} must be a valid text value`, { field: fieldName });
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new AppError(
      400,
      min === 1
        ? `${fieldName} is required`
        : `${fieldName} must be at least ${min} characters`,
      { field: fieldName }
    );
  }
  if (trimmed.length > max) {
    throw new AppError(400, `${fieldName} must not exceed ${max} characters`, { field: fieldName });
  }
  return trimmed;
}

function optionalString(value, fieldName, { max = 1000, defaultValue = null } = {}) {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} must be text`, { field: fieldName });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return defaultValue;
  if (trimmed.length > max) {
    throw new AppError(400, `${fieldName} must not exceed ${max} characters`, { field: fieldName });
  }
  return trimmed;
}

function requirePositiveNumber(value, fieldName, { max = 10000000 } = {}) {
  if (value === undefined || value === null || value === '') {
    throw new AppError(400, `${fieldName} is required`, { field: fieldName });
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError(400, `${fieldName} must be a number greater than 0`, { field: fieldName });
  }
  if (num > max) {
    throw new AppError(400, `${fieldName} must not exceed ${max}`, { field: fieldName });
  }
  return round2(num);
}

function requireNonNegativeNumber(value, fieldName, { max = 10000000, defaultValue } = {}) {
  if (value === undefined || value === null || value === '') {
    if (defaultValue !== undefined) return defaultValue;
    throw new AppError(400, `${fieldName} is required`, { field: fieldName });
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(400, `${fieldName} must be a valid non-negative number`, { field: fieldName });
  }
  if (num > max) {
    throw new AppError(400, `${fieldName} must not exceed ${max}`, { field: fieldName });
  }
  return round2(num);
}

function requireBoolean(value, fieldName, defaultValue = undefined) {
  if (value === undefined || value === null) {
    if (defaultValue !== undefined) return defaultValue;
    throw new AppError(400, `${fieldName} is required`, { field: fieldName });
  }
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  throw new AppError(400, `${fieldName} must be true or false`, { field: fieldName });
}

function requireEnum(value, fieldName, allowedValues, defaultValue = undefined) {
  if ((value === undefined || value === null || value === '') && defaultValue !== undefined) {
    return defaultValue;
  }
  if (typeof value !== 'string' || !allowedValues.includes(value.trim())) {
    throw new AppError(
      400,
      `${fieldName} must be one of: ${allowedValues.join(', ')}`,
      { field: fieldName, allowedValues }
    );
  }
  return value.trim();
}

function requireValidDate(value, fieldName = 'date', { allowEmpty = false, defaultValue = null } = {}) {
  if (value === undefined || value === null || value === '') {
    if (allowEmpty) return defaultValue;
    throw new AppError(400, `${fieldName} is required (YYYY-MM-DD)`, { field: fieldName });
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw new AppError(400, `${fieldName} must be in YYYY-MM-DD format`, { field: fieldName });
  }
  const clean = value.trim();
  const [year, month, day] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    throw new AppError(400, `${fieldName} is not a valid calendar date`, { field: fieldName });
  }
  return clean;
}

function requireEmail(value, fieldName = 'email') {
  const email = requireNonEmptyString(value, fieldName, { min: 5, max: 150 });
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new AppError(400, `Please provide a valid ${fieldName}`, { field: fieldName });
  }
  return email.toLowerCase();
}

function optionalSafeImageUrl(value, fieldName = 'image_url') {
  if (value === undefined) return undefined;
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null;
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} must be a valid URL or image path`, { field: fieldName });
  }
  const trimmed = value.trim();
  if (trimmed.length > 255) {
    throw new AppError(400, `${fieldName} must not exceed 255 characters`, { field: fieldName });
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    throw new AppError(400, `${fieldName} contains an unsupported URL scheme`, { field: fieldName });
  }
  return trimmed;
}

module.exports = {
  round2,
  todayDateStr,
  requirePositiveInt,
  requireNonEmptyString,
  optionalString,
  requirePositiveNumber,
  requireNonNegativeNumber,
  requireBoolean,
  requireEnum,
  requireValidDate,
  requireEmail,
  optionalSafeImageUrl
};
