import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getSetting } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'hometown-veggies-dev-secret-change-in-prod';
export const COOKIE_NAME = 'hv_admin_token';
export const AUTH_COOKIE_NAME = 'hv_auth_token';

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(-10);
  return digits.slice(-10);
}

export function getOwnerPhoneNumbers() {
  const raw = process.env.OWNER_PHONE_NUMBERS || '9025519125';
  return new Set(
    raw
      .split(',')
      .map((s) => normalizePhone(s))
      .filter((s) => s.length === 10)
  );
}

export function isOwnerPhone(phone) {
  const clean = normalizePhone(phone);
  return clean.length === 10 && getOwnerPhoneNumbers().has(clean);
}

export function getConfiguredAdminPin() {
  return String(process.env.ADMIN_PIN || '').trim();
}

export function verifyPinValue(pin) {
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) return false;
  const configuredPin = getConfiguredAdminPin();
  if (configuredPin) return cleanPin === configuredPin;
  const hash = getSetting('admin_pin_hash');
  return Boolean(hash && bcrypt.compareSync(cleanPin, hash));
}

export function signUserToken({ phone, role }) {
  return jwt.sign({ phone: normalizePhone(phone), role }, JWT_SECRET, { expiresIn: '7d' });
}

export function signAdminToken() {
  return jwt.sign({ role: 'owner' }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAdminToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function extractAuthToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return req.cookies?.[AUTH_COOKIE_NAME] || req.cookies?.[COOKIE_NAME] || '';
}

export function getAuthenticatedUser(req) {
  const token = extractAuthToken(req);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload?.role) return null;
    return {
      phone: payload.phone || '',
      role: payload.role === 'admin' ? 'owner' : payload.role,
    };
  } catch {
    return null;
  }
}

export function requireOwner(req, res, next) {
  const headerPin = String(req.headers['x-admin-pin'] || req.query?.pin || '').trim();
  if (headerPin && verifyPinValue(headerPin)) {
    req.admin = { role: 'owner', via: 'pin' };
    return next();
  }

  const token = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const role = payload?.role === 'admin' ? 'owner' : payload?.role;
    if (role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden: Owner access required' });
    }
    req.admin = { phone: payload.phone || '', role: 'owner' };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

export const requireAdmin = requireOwner;
