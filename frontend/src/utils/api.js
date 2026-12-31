const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').trim();

export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '') || '/api';
export const HEALTH_URL = `${API_BASE_URL}/health`;

const TOKEN_KEY = 'mr_shakers_token';
const USER_KEY = 'mr_shakers_user';
const CACHE_PREFIX = 'mr_shakers_swr_v1:';
const CACHE_TTL_MS = 5 * 60 * 1000;

const memoryCache = new Map();
const inflightGetRequests = new Map();

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Synchronously validate whether the stored JWT + user appear unexpired locally
 * so the UI can mount immediately while /auth/me verifies in the background.
 */
export function hasValidLocalSession() {
  const token = getAuthToken();
  const user = getStoredUser();
  if (!token || !user) return false;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number' && payload.exp <= Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isCacheableGet(path) {
  return (
    path.startsWith('/products') ||
    path.startsWith('/categories') ||
    path.startsWith('/analytics/') ||
    path.startsWith('/orders') ||
    path.startsWith('/purchases') ||
    path.startsWith('/expenses') ||
    path.startsWith('/feedback')
  );
}

export function getCachedApi(path) {
  const mem = memoryCache.get(path);
  if (mem && Date.now() - mem.ts < CACHE_TTL_MS) {
    return mem.data;
  }

  try {
    const raw = sessionStorage.getItem(`${CACHE_PREFIX}${path}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.ts >= CACHE_TTL_MS) {
      sessionStorage.removeItem(`${CACHE_PREFIX}${path}`);
      return null;
    }
    memoryCache.set(path, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

function setCachedApi(path, data) {
  const entry = { ts: Date.now(), data };
  memoryCache.set(path, entry);
  try {
    sessionStorage.setItem(`${CACHE_PREFIX}${path}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearApiCache() {
  memoryCache.clear();
  inflightGetRequests.clear();
  try {
    const keysToDelete = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keysToDelete.push(k);
    }
    keysToDelete.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

export function setAuthSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  localStorage.setItem('isAdminAuthenticated', 'true');
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem('isAdminAuthenticated');
  clearApiCache();
}

export function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCurrency(value, decimals = 0) {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return `Rs. ${safe.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })}`;
}

async function executeFetch(path, options) {
  const {
    method = 'GET',
    body = undefined,
    headers = {},
    auth = true
  } = options;

  const finalHeaders = { ...headers };
  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getAuthToken();
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    data = text ? { error: text } : null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearAuthSession();
      window.dispatchEvent(new CustomEvent('mr-shakers-unauthorized'));
    }
    throw new ApiError(
      data?.error || `Request failed (${response.status})`,
      response.status,
      data?.details || null
    );
  }

  return data;
}

export async function apiRequest(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();

  if (method !== 'GET') {
    clearApiCache();
    return executeFetch(path, options);
  }

  if (inflightGetRequests.has(path)) {
    return inflightGetRequests.get(path);
  }

  const requestPromise = executeFetch(path, options)
    .then((data) => {
      if (options.cache !== false && isCacheableGet(path)) {
        setCachedApi(path, data);
      }
      return data;
    })
    .finally(() => {
      inflightGetRequests.delete(path);
    });

  inflightGetRequests.set(path, requestPromise);
  return requestPromise;
}
