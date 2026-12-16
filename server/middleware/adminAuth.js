import { getAuthenticatedUser } from '../auth.js';

export function requireAdminPin(req, res, next) {
  const configuredPin = String(process.env.ADMIN_PIN || '').trim();
  const providedPin = String(req.headers['x-admin-pin'] || req.query?.pin || '').trim();

  if (configuredPin && providedPin && providedPin === configuredPin) {
    req.admin = { role: 'owner', via: 'pin' };
    return next();
  }

  const user = getAuthenticatedUser(req);
  if (user && user.role === 'owner') {
    req.admin = { phone: user.phone, role: 'owner', via: 'jwt' };
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Valid ADMIN_PIN or owner session required.' });
}
