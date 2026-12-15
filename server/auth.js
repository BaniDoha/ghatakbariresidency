import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const cookieName = 'ghatakbari_admin';
const sessionDuration = 12 * 60 * 60;

function authConfigured() {
  return Boolean(process.env.LEDGER_ADMIN_PASSWORD && process.env.LEDGER_SESSION_SECRET);
}

function cookieValue(request) {
  const cookies = String(request.headers.cookie || '').split(';');
  const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  return cookie?.slice(cookieName.length + 1) || '';
}

function signature(expiration) {
  return createHmac('sha256', process.env.LEDGER_SESSION_SECRET)
    .update(expiration)
    .digest('base64url');
}

function constantTimeEqual(left, right) {
  const leftHash = createHash('sha256').update(left).digest();
  const rightHash = createHash('sha256').update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function validSession(request) {
  if (!authConfigured()) return false;
  const [expiration, providedSignature] = cookieValue(request).split('.');
  if (!/^\d+$/.test(expiration || '') || Number(expiration) <= Math.floor(Date.now() / 1000)) return false;
  const expectedSignature = signature(expiration);
  const provided = Buffer.from(providedSignature || '');
  const expected = Buffer.from(expectedSignature);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function getAuthStatus(request) {
  const required = Boolean(process.env.VERCEL || process.env.LEDGER_ADMIN_PASSWORD || process.env.LEDGER_SESSION_SECRET);
  const configured = authConfigured();
  return {
    required,
    configured,
    authenticated: required ? configured && validSession(request) : true,
  };
}

export function verifyAdminPassword(password) {
  if (!authConfigured() || typeof password !== 'string') return false;
  return constantTimeEqual(password, process.env.LEDGER_ADMIN_PASSWORD);
}

export function createSessionCookie(request) {
  const expiration = String(Math.floor(Date.now() / 1000) + sessionDuration);
  const secure = process.env.VERCEL || request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${cookieName}=${expiration}.${signature(expiration)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${sessionDuration}${secure}`;
}

export function clearSessionCookie(request) {
  const secure = process.env.VERCEL || request.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return `${cookieName}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0${secure}`;
}
