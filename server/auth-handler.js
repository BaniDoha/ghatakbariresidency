import { clearSessionCookie, createSessionCookie, getAuthStatus, verifyAdminPassword } from './auth.js';
import { readJson, sendJson } from './http-utils.js';

export async function handleAuthRequest(request, response) {
  if (request.method === 'GET') {
    sendJson(response, 200, getAuthStatus(request));
    return;
  }
  if (request.method === 'DELETE') {
    sendJson(response, 200, { authenticated: false }, { 'Set-Cookie': clearSessionCookie(request) });
    return;
  }
  if (request.method !== 'POST') {
    sendJson(response, 405, { error: 'Method not allowed.' }, { Allow: 'GET, POST, DELETE' });
    return;
  }

  const status = getAuthStatus(request);
  if (!status.configured) {
    sendJson(response, 503, { error: 'Admin authentication is not configured on the server.' });
    return;
  }

  let body;
  try {
    body = await readJson(request);
  } catch {
    sendJson(response, 400, { error: 'Request body must be valid JSON.' });
    return;
  }
  if (!verifyAdminPassword(body.password)) {
    sendJson(response, 401, { error: 'Incorrect admin password.' });
    return;
  }
  sendJson(response, 200, { authenticated: true }, { 'Set-Cookie': createSessionCookie(request) });
}

export function requireAuthentication(request, response) {
  const status = getAuthStatus(request);
  if (!status.configured && status.required) {
    sendJson(response, 503, { error: 'Admin authentication is not configured on the server.' });
    return false;
  }
  if (!status.authenticated) {
    sendJson(response, 401, { error: 'Admin sign-in is required.' });
    return false;
  }
  return true;
}
