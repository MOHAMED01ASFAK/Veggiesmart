import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getSetting } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'hometown-veggies-dev-secret-change-in-prod';
export const COOKIE_NAME = 'hv_admin_token';

export function getConfiguredAdminPin() {
  return String(process.env.ADMIN_PIN || '1234').trim();
}

export function verifyPinValue(pin) {
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) return false;
  if (cleanPin === getConfiguredAdminPin()) return true;
  const hash = getSetting('admin_pin_hash');
  return Boolean(hash && bcrypt.compareSync(cleanPin, hash));
}

export function signAdminToken() {
  return jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyAdminToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function requireAdmin(req, res, next) {
  const headerPin = req.headers['x-admin-pin'];
  if (headerPin && verifyPinValue(headerPin)) {
    req.admin = { role: 'admin', via: 'pin' };
    return next();
  }

  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = verifyAdminToken(token);
    if (payload?.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    req.admin = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}
