import { createServer } from 'node:http';
import { existsSync, createReadStream } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { database } from './db/connection.js';
import { initializeDatabase } from './db/init.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
initializeDatabase();

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  let body = '';
  for await (const chunk of request) body += chunk;
  return JSON.parse(body || '{}');
}

function serveStatic(request, response) {
  const requestedPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const filePath = resolve(root, 'dist', `.${requestedPath}`);
  const distPath = resolve(root, 'dist');
  const safePath = filePath.startsWith(`${distPath}\\`) || filePath.startsWith(`${distPath}/`);
  const target = safePath && existsSync(filePath) ? filePath : join(distPath, 'index.html');
  if (!existsSync(target)) {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Build the app first with npm run build.');
    return;
  }
  response.writeHead(200, { 'Content-Type': mimeTypes[extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(response);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname === '/api/transactions' && request.method === 'GET') {
    const transactions = database.prepare(`
      SELECT id, type, name, transaction_date AS date, amount, payment_mode AS paymentMode, details
      FROM transactions ORDER BY transaction_date DESC, id DESC LIMIT 100
    `).all();
    sendJson(response, 200, transactions);
    return;
  }

  if (url.pathname === '/api/withdrawals' && request.method === 'GET') {
    const withdrawals = database.prepare(`
      SELECT id, withdrawal_date AS date, amount, withdrawn_by AS withdrawnBy
      FROM atm_withdrawals ORDER BY withdrawal_date DESC, id DESC LIMIT 100
    `).all();
    sendJson(response, 200, withdrawals);
    return;
  }

  if (url.pathname === '/api/summary' && request.method === 'GET') {
    const year = String(url.searchParams.get('year') || new Date().getFullYear());
    const totals = database.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE 0 END), 0) AS credits,
        COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) AS debits,
        COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Cash' THEN amount ELSE 0 END), 0) AS cash,
        COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Online' THEN amount ELSE 0 END), 0) AS online,
        COALESCE(SUM(CASE WHEN type = 'credit' AND payment_mode = 'Due' THEN amount ELSE 0 END), 0) AS due,
        COALESCE(SUM(CASE WHEN payment_mode = 'Cash' AND type = 'credit' THEN amount WHEN payment_mode = 'Cash' AND type = 'debit' THEN -amount ELSE 0 END), 0) +
          COALESCE((SELECT SUM(amount) FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = ?), 0) AS cashBalance,
        COALESCE(SUM(CASE WHEN payment_mode = 'Online' AND type = 'credit' THEN amount WHEN payment_mode = 'Online' AND type = 'debit' THEN -amount ELSE 0 END), 0) -
          COALESCE((SELECT SUM(amount) FROM atm_withdrawals WHERE substr(withdrawal_date, 1, 4) = ?), 0) AS bankBalance,
        COUNT(*) AS count
      FROM transactions WHERE substr(transaction_date, 1, 4) = ?
    `).get(year, year, year);
    sendJson(response, 200, { ...totals, balance: totals.credits - totals.debits, year });
    return;
  }

  if (url.pathname === '/api/withdrawals' && request.method === 'POST') {
    try {
      const entry = await readJson(request);
      const withdrawalDate = String(entry.date || '');
      const amount = Number(entry.amount);
      const withdrawnBy = String(entry.withdrawnBy || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(withdrawalDate) || !Number.isFinite(amount) || amount <= 0) {
        sendJson(response, 400, { error: 'Enter a valid date and positive withdrawal amount.' });
        return;
      }
      const result = database.prepare(`
        INSERT INTO atm_withdrawals (withdrawal_date, amount, withdrawn_by)
        VALUES (?, ?, ?)
      `).run(withdrawalDate, amount, withdrawnBy);
      sendJson(response, 201, { id: Number(result.lastInsertRowid) });
    } catch {
      sendJson(response, 400, { error: 'The ATM withdrawal could not be saved.' });
    }
    return;
  }

  if (url.pathname === '/api/transactions' && request.method === 'POST') {
    try {
      const entry = await readJson(request);
      const type = entry.type === 'debit' ? 'debit' : entry.type === 'credit' ? 'credit' : '';
      const name = String(entry.name || '').trim();
      const transactionDate = String(entry.date || '');
      const amount = Number(entry.amount);
      const paymentMode = String(entry.paymentMode || '');
      const allowedModes = type === 'credit' ? ['Online', 'Cash', 'Due'] : ['Online', 'Cash'];
      if (!type || !name || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) || !Number.isFinite(amount) || amount <= 0 || !allowedModes.includes(paymentMode)) {
        sendJson(response, 400, { error: 'Enter a valid type, date, name, positive amount, and payment method.' });
        return;
      }
      const result = database.prepare(`
        INSERT INTO transactions (type, name, transaction_date, amount, payment_mode, details)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(type, name, transactionDate, amount, paymentMode, String(entry.details || '').trim());
      sendJson(response, 201, { id: Number(result.lastInsertRowid) });
    } catch {
      sendJson(response, 400, { error: 'The transaction could not be saved.' });
    }
    return;
  }

  const deleteMatch = url.pathname.match(/^\/api\/transactions\/(\d+)$/);
  if (deleteMatch && request.method === 'DELETE') {
    const result = database.prepare('DELETE FROM transactions WHERE id = ?').run(Number(deleteMatch[1]));
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  const withdrawalDeleteMatch = url.pathname.match(/^\/api\/withdrawals\/(\d+)$/);
  if (withdrawalDeleteMatch && request.method === 'DELETE') {
    const result = database.prepare('DELETE FROM atm_withdrawals WHERE id = ?').run(Number(withdrawalDeleteMatch[1]));
    sendJson(response, result.changes ? 200 : 404, { deleted: Boolean(result.changes) });
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }
  serveStatic(request, response);
});

const port = Number(process.env.PORT || 3001);
server.listen(port, () => console.log(`Society ledger server listening on http://localhost:${port}`));