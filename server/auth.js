import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { getSetting, setSetting } from './db.js';

export const COOKIE_NAME = 'hv_admin_token';
export const AUTH_COOKIE_NAME = 'hv_auth_token';

let cachedJwtSecret = null;

export function getJwtSecret() {
  const envSecret = String(process.env.JWT_SECRET || '').trim();
  if (envSecret.length >= 16 && !envSecret.startsWith('change_this')) {
    return envSecret;
  }
  if (cachedJwtSecret) return cachedJwtSecret;
  const stored = getSetting('jwt_secret');
  if (typeof stored === 'string' && stored.length >= 16) {
    cachedJwtSecret = stored;
    return stored;
  }
  const generated = 'k' + crypto.randomBytes(32).toString('hex');
  setSetting('jwt_secret', generated);
  cachedJwtSecret = generated;
  return generated;
}

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
  return digits.slice(-10);
}

export function verifyPinValue(pin) {
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) return false;
  const hash = getSetting('admin_pin_hash');
  if (hash) {
    return bcrypt.compareSync(cleanPin, String(hash));
  }
  const envPin = String(process.env.ADMIN_PIN || '').trim();
  if (envPin) {
    return cleanPin === envPin;
  }
  if (process.env.NODE_ENV !== 'production') {
    return cleanPin === '1234';
  }
  return false;
}

export function signCustomerToken({ phone }) {
  return jwt.sign({ phone: normalizePhone(phone), role: 'customer' }, getJwtSecret(), {
    expiresIn: '90d',
  });
}

export function signAdminToken() {
  return jwt.sign({ role: 'owner' }, getJwtSecret(), { expiresIn: '30d' });
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function getCustomerFromRequest(req) {
  let token = '';
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else {
    token = req.cookies?.[AUTH_COOKIE_NAME] || '';
  }
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    if (payload?.role !== 'customer' || !payload?.phone) return null;
    return { phone: normalizePhone(payload.phone), role: 'customer' };
  } catch {
    return null;
  }
}

export function getOwnerFromRequest(req) {
  const token = req.cookies?.[COOKIE_NAME] || '';
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    if (payload?.role !== 'owner') return null;
    return { role: 'owner' };
  } catch {
    return null;
  }
}

export function getAuthenticatedUser(req) {
  return getCustomerFromRequest(req);
}

export function requireOwner(req, res, next) {
  const owner = getOwnerFromRequest(req);
  if (!owner) {
    return res.status(401).json({ error: 'Owner authentication required' });
  }
  req.admin = owner;
  next();
}

export const requireAdmin = requireOwner;

export function rateLimit({ windowMs, max, keyFn, message = 'Too many requests. Please try again later.' }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = String(keyFn(req) || req.ip || 'unknown');
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: message });
    }
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    next();
  };
}
