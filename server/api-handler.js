import { all, get, run } from './db/connection.js';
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

// Opening cash/bank balances for a reporting year. 2026 uses the fixed carry-forward
// figures; later years open with the closing balances of 2026.
async function openingBalances(year) {
  if (year === 2026) return { openingCash: 1100, openingBank: 3168 - 6721 };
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
  return { openingCash: carryForward.cashBalance, openingBank: carryForward.bankBalance };
}

export async function handleApiRequest(request, response) {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/api/auth') {
    await handleAuthRequest(request, response);
    return;
  }
  if (!url.pathname.startsWith('/api/')) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }
  if (!requireAuthentication(request, response)) return;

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
    const { openingCash, openingBank } = await openingBalances(year);
    const selectedWithdrawals = await get(`
      SELECT COALESCE(SUM(amount), 0) AS amount
      FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = ?
    `, [String(year)]);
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

  if (url.pathname === '/api/reports' && request.method === 'GET') {
    const year = Number(url.searchParams.get('year') || new Date().getFullYear());
    if (![2026, 2027].includes(year)) {
      sendJson(response, 400, { error: 'Select a supported reporting year.' });
      return;
    }
    const yearText = String(year);
    const [txRows, withdrawalRows, opening] = await Promise.all([
      all(`
        SELECT CAST(substr(transaction_date, 6, 2) AS INTEGER) AS month,
          COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Cash' THEN amount ELSE 0 END), 0) AS cashCollection,
          COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Online' THEN amount ELSE 0 END), 0) AS onlineCollection,
          COALESCE(SUM(CASE WHEN type = 'debit' AND payment_mode = 'Cash' THEN amount ELSE 0 END), 0) AS cashExpenses,
          COALESCE(SUM(CASE WHEN type = 'debit' AND payment_mode = 'Online' THEN amount ELSE 0 END), 0) AS onlineExpenses
        FROM transactions WHERE substr(transaction_date, 1, 4) = ? GROUP BY month
      `, [yearText]),
      all(`
        SELECT CAST(substr(withdrawal_date, 6, 2) AS INTEGER) AS month, COALESCE(SUM(amount), 0) AS withdrawals
        FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = ? GROUP BY month
      `, [yearText]),
      openingBalances(year),
    ]);
    let cashBalance = opening.openingCash;
    let bankBalance = opening.openingBank;
    const months = Array.from({ length: 12 }, (_, index) => {
      const tx = txRows.find((row) => Number(row.month) === index + 1) || {};
      const withdrawals = Number(withdrawalRows.find((row) => Number(row.month) === index + 1)?.withdrawals || 0);
      const row = {
        month: index + 1,
        cashCollection: Number(tx.cashCollection || 0),
        onlineCollection: Number(tx.onlineCollection || 0),
        cashExpenses: Number(tx.cashExpenses || 0),
        onlineExpenses: Number(tx.onlineExpenses || 0),
        withdrawals,
      };
      row.openingCash = cashBalance;
      row.openingBank = bankBalance;
      cashBalance += row.cashCollection - row.cashExpenses + withdrawals;
      bankBalance += row.onlineCollection - row.onlineExpenses - withdrawals;
      row.closingCash = cashBalance;
      row.closingBank = bankBalance;
      return row;
    });
    sendJson(response, 200, { year, months });
    return;
  }

  if (url.pathname === '/api/withdrawals' && request.method === 'POST') {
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
    const result = await run('DELETE FROM transactions WHERE id = ?', [Number(transactionId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  const withdrawalId = url.pathname.match(/^\/api\/withdrawals\/(\d+)$/)?.[1] || url.searchParams.get('id');
  if (url.pathname.startsWith('/api/withdrawals') && request.method === 'DELETE' && withdrawalId && /^\d+$/.test(withdrawalId)) {
    const result = await run('DELETE FROM atm_withdrawals WHERE id = ?', [Number(withdrawalId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  const residentId = url.pathname.match(/^\/api\/residents\/(\d+)$/)?.[1] || url.searchParams.get('id');
  if (url.pathname.startsWith('/api/residents') && request.method === 'DELETE' && residentId && /^\d+$/.test(residentId)) {
    const result = await run('DELETE FROM residents WHERE id = ?', [Number(residentId)]);
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
}
