import { clearSessionCookie, createSessionCookie, getAuthStatus, verifyAdminPassword } from './auth.js';
import { get } from './db/connection.js';
import { readJson, sendJson } from './http-utils.js';

export async function handleAuthRequest(request, response) {
  if (request.method === 'GET') {
    sendJson(response, 200, await getAuthStatus(request));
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

  let body;
  try {
    body = await readJson(request);
  } catch {
    sendJson(response, 400, { error: 'Request body must be valid JSON.' });
    return;
  }
  const status = await getAuthStatus(request);
  if (!status.configured) {
    sendJson(response, 503, { error: 'Authentication is not configured on the server.' });
    return;
  }
  if (body.loginType === 'resident') {
    const userId = String(body.userId || '').trim();
    if (!userId) {
      sendJson(response, 400, { error: 'Enter your user ID.' });
      return;
    }
    const user = await get(`
      SELECT user_id AS userId, user_name AS name, surname, role, status
      FROM users
      WHERE user_id = ?
    `, [userId]);
    if (!user) {
      sendJson(response, 401, { error: 'Resident details are incorrect.' });
      return;
    }
    if (user.status !== 'approved') {
      sendJson(response, 403, { error: 'Your registration is pending admin approval.' });
      return;
    }
    sendJson(response, 200, {
      authenticated: true,
      role: user.role,
      userId: user.userId,
      name: `${user.name} ${user.surname}`.trim(),
    }, { 'Set-Cookie': createSessionCookie(request, { userId: user.userId, role: user.role, name: `${user.name} ${user.surname}`.trim() }) });
    return;
  }

  if (!verifyAdminPassword(body.password)) {
    sendJson(response, 401, { error: 'Incorrect admin password.' });
    return;
  }
  sendJson(response, 200, { authenticated: true, role: 'admin', userId: 'admin', name: 'Administrator' }, {
    'Set-Cookie': createSessionCookie(request, { userId: 'admin', role: 'admin', name: 'Administrator' }),
  });
}

export async function requireAuthentication(request, response, roles) {
  const status = await getAuthStatus(request);
  if (!status.configured && status.required) {
    sendJson(response, 503, { error: 'Admin authentication is not configured on the server.' });
    return false;
  }
  if (!status.authenticated) {
    sendJson(response, 401, { error: 'Sign-in is required.' });
    return false;
  }
  if (roles && !roles.includes(status.role)) {
    sendJson(response, 403, { error: 'You do not have access to this feature.' });
    return false;
  }
  return status;
}
