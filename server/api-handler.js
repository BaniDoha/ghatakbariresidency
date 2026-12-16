import { all, get, run } from './db/connection.js';
import { randomBytes } from 'node:crypto';
import { handleAuthRequest, requireAuthentication } from './auth-handler.js';
import { readJson, sendJson } from './http-utils.js';

function parseResident(value) {
  const name = String(value.name || '').trim();
  const flatNumber = String(value.flatNumber || '').trim();
  const phone = String(value.phone || '').trim();
  const email = String(value.email || '').trim();
  const payableAmount = value.payableAmount === undefined || value.payableAmount === '' ? 0 : Number(value.payableAmount);
  if (!name || !flatNumber || !phone) return null;
  if (!Number.isFinite(payableAmount) || payableAmount < 0) return null;
  return { name, flatNumber, phone, email, payableAmount };
}

function isUniqueConstraintError(error) {
  return String(error.message || '').toLowerCase().includes('unique constraint');
}

function parseUser(value) {
  const name = String(value.name || '').trim();
  const surname = String(value.surname || '').trim();
  const mobile = String(value.mobile || '').trim();
  if (!name || !surname || !/^\d{10}$/.test(mobile)) return null;
  return { name, surname, mobile };
}

function createUserId() {
  return `USR-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function requireRole(response, auth, roles) {
  if (roles.includes(auth.role)) return true;
  sendJson(response, 403, { error: 'You do not have access to this feature.' });
  return false;
}

export async function handleApiRequest(request, response) {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/api/auth') {
    await handleAuthRequest(request, response);
    return;
  }
  if (url.pathname === '/api/users/register' && request.method === 'POST') {
    let body;
    try {
      body = await readJson(request);
    } catch {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    const user = parseUser(body);
    if (!user) {
      sendJson(response, 400, { error: 'Enter a name, surname, and 10-digit mobile number.' });
      return;
    }
    const userId = createUserId();
    try {
      await run(`
        INSERT INTO users (user_name, surname, mobile, user_id, role, access_tab, status)
        VALUES (?, ?, ?, ?, 'resident', 'Report', 'pending')
      `, [user.name, user.surname, user.mobile, userId]);
      sendJson(response, 201, {
        userId,
        status: 'pending',
        message: 'Registration submitted. An administrator must approve it before login.',
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        sendJson(response, 409, { error: 'A user with this mobile number is already registered.' });
        return;
      }
      throw error;
    }
    return;
  }
  if (!url.pathname.startsWith('/api/')) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }
  const auth = await requireAuthentication(request, response);
  if (!auth) return;

  if (url.pathname === '/api/users' && request.method === 'GET') {
    if (!requireRole(response, auth, ['admin'])) return;
    const users = await all(`
      SELECT id, user_name AS name, surname, mobile, user_id AS userId,
        role, access_tab AS accessTab, status, created_at AS createdAt, approved_at AS approvedAt
      FROM users ORDER BY status = 'pending' DESC, created_at DESC
    `);
    sendJson(response, 200, users);
    return;
  }

  const userId = url.pathname.match(/^\/api\/users\/([^/]+)$/)?.[1];
  if (userId && url.pathname.startsWith('/api/users/') && request.method === 'PUT') {
    if (!requireRole(response, auth, ['admin'])) return;
    let body;
    try {
      body = await readJson(request);
    } catch {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    const role = body.role === 'admin' ? 'admin' : body.role === 'resident' ? 'resident' : '';
    if (!role) {
      sendJson(response, 400, { error: 'Select a valid role.' });
      return;
    }
    const result = await run(`
      UPDATE users
      SET role = ?, access_tab = ?, status = 'approved', approved_at = CURRENT_TIMESTAMP
      WHERE user_id = ? AND status = 'pending'
    `, [role, role === 'admin' ? 'Ledger' : 'Report', userId]);
    sendJson(response, result.changes ? 200 : 404, { approved: Boolean(result.changes) });
    return;
  }

  if (url.pathname === '/api/transactions' && request.method === 'GET') {
    const year = url.searchParams.get('year');
    const transactions = await all(`
      SELECT id, type, name, transaction_date AS date, amount, payment_mode AS paymentMode, details
      FROM transactions
      WHERE ? IS NULL OR substr(transaction_date, 1, 4) = ?
      ORDER BY transaction_date DESC, id DESC
    `, [year, year]);
    sendJson(response, 200, transactions);
    return;
  }

  if (url.pathname === '/api/withdrawals' && request.method === 'GET') {
    const year = url.searchParams.get('year');
    const withdrawals = await all(`
      SELECT id, withdrawal_date AS date, amount, withdrawn_by AS withdrawnBy
      FROM atm_withdrawals
      WHERE ? IS NULL OR substr(withdrawal_date, 1, 4) = ?
      ORDER BY withdrawal_date DESC, id DESC
    `, [year, year]);
    sendJson(response, 200, withdrawals);
    return;
  }

  if (url.pathname === '/api/residents' && request.method === 'GET') {
    if (!requireRole(response, auth, ['admin'])) return;
    const residents = await all(`
      SELECT id, name, flat_number AS flatNumber, phone, email,
        COALESCE(payable_amount, 0) AS payableAmount
      FROM residents ORDER BY flat_number COLLATE NOCASE, name COLLATE NOCASE
    `);
    sendJson(response, 200, residents);
    return;
  }

  if (url.pathname === '/api/summary' && request.method === 'GET') {
    const year = Number(url.searchParams.get('year') || new Date().getFullYear());
    if (![2026, 2027].includes(year)) {
      sendJson(response, 400, { error: 'Select a supported reporting year.' });
      return;
    }
    const totals = await get(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE 0 END), 0) AS credits,
        COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) AS debits,
        COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Cash' THEN amount ELSE 0 END), 0) AS cash,
        COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Online' THEN amount ELSE 0 END), 0) AS online,
        COALESCE(SUM(CASE WHEN type = 'debit' AND payment_mode = 'Cash' THEN amount ELSE 0 END), 0) AS cashDebits,
        COALESCE(SUM(CASE WHEN type = 'debit' AND payment_mode = 'Online' THEN amount ELSE 0 END), 0) AS onlineDebits,
        COUNT(*) AS count
      FROM transactions WHERE substr(transaction_date, 1, 4) = ?
    `, [String(year)]);
    const carryForward = await get(`
      SELECT
        COALESCE((SELECT cash_balance FROM account_balances WHERE year = 2025), 1100) +
          COALESCE(SUM(CASE WHEN payment_mode = 'Cash' AND type = 'credit' THEN amount
            WHEN payment_mode = 'Cash' AND type = 'debit' THEN -amount ELSE 0 END), 0) +
          COALESCE((SELECT SUM(amount) FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = '2026'), 0) AS cashBalance,
        COALESCE((SELECT bank_balance FROM account_balances WHERE year = 2025), 3168) +
          COALESCE((SELECT bank_adjustment FROM account_balances WHERE year = 2026), -6721) +
          COALESCE(SUM(CASE WHEN payment_mode = 'Online' AND type = 'credit' THEN amount
            WHEN payment_mode = 'Online' AND type = 'debit' THEN -amount ELSE 0 END), 0) -
          COALESCE((SELECT SUM(amount) FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = '2026'), 0) AS bankBalance
      FROM transactions WHERE substr(transaction_date, 1, 4) = '2026'
    `);
    const selectedWithdrawals = await get(`
      SELECT COALESCE(SUM(amount), 0) AS amount
      FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = ?
    `, [String(year)]);
    const openingCash = year === 2026 ? 1100 : carryForward.cashBalance;
    const openingBank = year === 2026 ? 3168 - 6721 : carryForward.bankBalance;
    const cashBalance = openingCash +
      (totals.cash - totals.cashDebits) +
      selectedWithdrawals.amount;
    const bankBalance = openingBank +
      (totals.online - totals.onlineDebits) -
      selectedWithdrawals.amount;
    const balance = cashBalance + bankBalance;
    sendJson(response, 200, { ...totals, cashBalance, bankBalance, balance, year });
    return;
  }

  if (url.pathname === '/api/withdrawals' && request.method === 'POST') {
    if (!requireRole(response, auth, ['admin'])) return;
    let entry;
    try {
      entry = await readJson(request);
    } catch {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    const withdrawalDate = String(entry.date || '');
    const amount = Number(entry.amount);
    const withdrawnBy = String(entry.withdrawnBy || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(withdrawalDate) || !Number.isFinite(amount) || amount <= 0) {
      sendJson(response, 400, { error: 'Enter a valid date and positive withdrawal amount.' });
      return;
    }
    const result = await run(`
      INSERT INTO atm_withdrawals (withdrawal_date, amount, withdrawn_by)
      VALUES (?, ?, ?)
    `, [withdrawalDate, amount, withdrawnBy]);
    sendJson(response, 201, { id: Number(result.lastInsertRowid) });
    return;
  }

  if (url.pathname === '/api/residents' && ['POST', 'PUT'].includes(request.method)) {
    if (!requireRole(response, auth, ['admin'])) return;
    let resident;
    try {
      resident = await readJson(request);
    } catch {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    const values = parseResident(resident);
    if (!values) {
      sendJson(response, 400, { error: 'Enter the resident name, flat number, phone number, and a valid payable amount.' });
      return;
    }
    try {
      if (request.method === 'POST') {
        const result = await run(`
          INSERT INTO residents (name, flat_number, phone, email, payable_amount)
          VALUES (?, ?, ?, ?, ?)
        `, [values.name, values.flatNumber, values.phone, values.email, values.payableAmount]);
        sendJson(response, 201, { id: Number(result.lastInsertRowid) });
      } else {
        const residentId = Number(resident.id);
        if (!Number.isInteger(residentId) || residentId <= 0) {
          sendJson(response, 400, { error: 'A valid resident ID is required.' });
          return;
        }
        const result = await run(`
          UPDATE residents
          SET name = ?, flat_number = ?, phone = ?, email = ?, payable_amount = ?
          WHERE id = ?
        `, [values.name, values.flatNumber, values.phone, values.email, values.payableAmount, residentId]);
        sendJson(response, result.changes ? 200 : 404, { updated: Boolean(result.changes) });
      }
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        sendJson(response, 409, { error: 'A resident is already registered with this flat number or phone number.' });
        return;
      }
      throw error;
    }
    return;
  }

  if (url.pathname === '/api/transactions' && request.method === 'POST') {
    if (!requireRole(response, auth, ['admin'])) return;
    let entry;
    try {
      entry = await readJson(request);
    } catch {
      sendJson(response, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    const type = entry.type === 'debit' ? 'debit' : entry.type === 'credit' ? 'credit' : '';
    const name = String(entry.name || '').trim();
    const transactionDate = String(entry.date || '');
    const amount = Number(entry.amount);
    const paymentMode = String(entry.paymentMode || '');
    const allowedModes = ['Online', 'Cash'];
    if (!type || !name || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) || !Number.isFinite(amount) || amount <= 0 || !allowedModes.includes(paymentMode)) {
      sendJson(response, 400, { error: 'Enter a valid type, date, name, positive amount, and payment method.' });
      return;
    }
    const result = await run(`
      INSERT INTO transactions (type, name, transaction_date, amount, payment_mode, details)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [type, name, transactionDate, amount, paymentMode, String(entry.details || '').trim()]);
    sendJson(response, 201, { id: Number(result.lastInsertRowid) });
    return;
  }

  const transactionId = url.pathname.match(/^\/api\/transactions\/(\d+)$/)?.[1] || url.searchParams.get('id');
  if (url.pathname.startsWith('/api/transactions') && request.method === 'DELETE' && transactionId && /^\d+$/.test(transactionId)) {
    if (!requireRole(response, auth, ['admin'])) return;
    const result = await run('DELETE FROM transactions WHERE id = ?', [Number(transactionId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  const withdrawalId = url.pathname.match(/^\/api\/withdrawals\/(\d+)$/)?.[1] || url.searchParams.get('id');
  if (url.pathname.startsWith('/api/withdrawals') && request.method === 'DELETE' && withdrawalId && /^\d+$/.test(withdrawalId)) {
    if (!requireRole(response, auth, ['admin'])) return;
    const result = await run('DELETE FROM atm_withdrawals WHERE id = ?', [Number(withdrawalId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  const residentId = url.pathname.match(/^\/api\/residents\/(\d+)$/)?.[1] || url.searchParams.get('id');
  if (url.pathname.startsWith('/api/residents') && request.method === 'DELETE' && residentId && /^\d+$/.test(residentId)) {
    if (!requireRole(response, auth, ['admin'])) return;
    const result = await run('DELETE FROM residents WHERE id = ?', [Number(residentId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
}
