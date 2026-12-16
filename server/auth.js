import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { get } from './db/connection.js';

const cookieName = 'ghatakbari_session';
const sessionDuration = 12 * 60 * 60;

function authConfigured() {
  return Boolean(process.env.LEDGER_ADMIN_PASSWORD && process.env.LEDGER_SESSION_SECRET);
}

function cookieValue(request) {
  const cookies = String(request.headers.cookie || '').split(';');
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  return cookie?.slice(cookieName.length + 1) || '';
}

function signature(expiration, payload) {
  return createHmac('sha256', process.env.LEDGER_SESSION_SECRET)
    .update(`${expiration}.${payload}`)
    .digest('base64url');
}

function constantTimeEqual(left, right) {
  const leftHash = createHash('sha256').update(left).digest();
  const rightHash = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function sessionIdentity(request) {
  if (!authConfigured()) return false;
  const [expiration, encodedPayload, providedSignature] = cookieValue(request).split('.');
  if (!/^\d+$/.test(expiration || '') || Number(expiration) <= Math.floor(Date.now() / 1000)) return false;
  if (!encodedPayload || !providedSignature) return false;
  const expectedSignature = signature(expiration, encodedPayload);
  const provided = Buffer.from(providedSignature || '');
  const expected = Buffer.from(expectedSignature);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return false;
  try {
    const identity = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!identity.userId || !['admin', 'resident'].includes(identity.role)) return false;
    return identity;
  } catch {
    return false;
  }
}

export async function getAuthStatus(request) {
  const required = Boolean(process.env.VERCEL || process.env.LEDGER_ADMIN_PASSWORD || process.env.LEDGER_SESSION_SECRET);
  const configured = authConfigured();
  if (!required) {
    return { required, configured, authenticated: true, role: 'admin', userId: 'local-admin', name: 'Local administrator' };
  }
  const identity = sessionIdentity(request);
  if (!configured || !identity) {
    return { required, configured, authenticated: false, role: null, userId: null, name: null };
  }
  if (identity.role === 'admin') {
    return { required, configured, authenticated: true, role: 'admin', userId: identity.userId, name: identity.name || 'Administrator' };
  }
  const user = await get(`
    SELECT user_id AS userId, role, status, user_name AS name, surname
    FROM users WHERE user_id = ? AND status = 'approved'
  `, [identity.userId]);
  if (!user || user.role !== identity.role) {
    return { required, configured, authenticated: false, role: null, userId: null, name: null };
  }
  return {
    required,
    configured,
    authenticated: true,
    role: user.role,
    userId: user.userId,
    name: `${user.name} ${user.surname}`.trim(),
  };
}

export function verifyAdminPassword(password) {
  if (!authConfigured() || typeof password !== 'string') return false;
  return constantTimeEqual(password, process.env.LEDGER_ADMIN_PASSWORD);
}

export function createSessionCookie(request, identity) {
  const expiration = String(Math.floor(Date.now() / 1000) + sessionDuration);
  const payload = Buffer.from(JSON.stringify(identity), 'utf8').toString('base64url');
  const secure = process.env.VERCEL || request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${cookieName}=${expiration}.${payload}.${signature(expiration, payload)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${sessionDuration}${secure}`;
}

export function clearSessionCookie(request) {
  const secure = process.env.VERCEL || request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${cookieName}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`;
}
