import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const testDirectory = mkdtempSync(join(tmpdir(), 'ghatakbari-ledger-'));
const databasePath = join(testDirectory, 'society.sqlite');
const legacyDatabase = new DatabaseSync(databasePath);
legacyDatabase.exec(`
  CREATE TABLE atm_withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    withdrawal_date TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount > 0),
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  INSERT INTO atm_withdrawals (id, withdrawal_date, amount, details)
  VALUES (1, '2026-01-02', 25, 'Legacy withdrawal');
`);
legacyDatabase.close();
const probe = createServer();
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
const { port } = probe.address();
await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
const base = `http://127.0.0.1:${port}`;
const insertedIds = [];
const insertedWithdrawalIds = [];
let child;

async function json(path, options) {
  const response = await fetch(`${base}${path}`, options);
  return { response, payload: await response.json() };
}

async function startServer(requireAdmin = false) {
  const env = { ...process.env, PORT: String(port), LEDGER_DB_PATH: databasePath };
  delete env.TURSO_DATABASE_URL;
  delete env.TURSO_AUTH_TOKEN;
  delete env.VERCEL;
  delete env.LEDGER_ADMIN_PASSWORD;
  delete env.LEDGER_SESSION_SECRET;
  if (requireAdmin) {
    env.LEDGER_ADMIN_PASSWORD = 'test-admin-password';
    env.LEDGER_SESSION_SECRET = 'test-session-secret';
  }
  const server = spawn(process.execPath, ['server/dbscript.js'], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (data) => {
      if (data.toString().includes('listening')) resolve();
    });
    server.once('error', reject);
    server.once('exit', (code) => reject(new Error(`Server exited with code ${code}.`)));
  });
  return server;
}

async function stopServer(server) {
  if (!server || server.exitCode !== null) return;
  const exited = once(server, 'exit');
  server.kill();
  await exited;
}

try {
  child = await startServer();

  const localSession = await json('/api/auth');
  if (!localSession.payload.authenticated || localSession.payload.required) {
    throw new Error('Local development should not require admin sign-in by default.');
  }

  const before = await json('/api/summary?year=2026');
  const testEntries = [
    { type: 'credit', name: 'API Test Credit', date: '2026-12-13', amount: 123, paymentMode: 'Online' },
    { type: 'debit', name: 'API Test Debit', date: '2026-12-13', amount: 23, paymentMode: 'Cash' },
    { type: 'credit', name: 'API Test Cash Credit', date: '2026-12-13', amount: 50, paymentMode: 'Cash' },
    { type: 'debit', name: 'API Test Bank Debit', date: '2026-12-13', amount: 10, paymentMode: 'Online' },
  ];

  for (const entry of testEntries) {
    const result = await json('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (result.response.status !== 201) throw new Error(`Save failed: ${JSON.stringify(result.payload)}`);
    insertedIds.push(result.payload.id);
  }

  const withdrawalResult = await json('/api/withdrawals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date: '2026-12-13', amount: 30, withdrawnBy: 'API test operator' }),
  });
  if (withdrawalResult.response.status !== 201) throw new Error(`ATM withdrawal failed: ${JSON.stringify(withdrawalResult.payload)}`);
  insertedWithdrawalIds.push(withdrawalResult.payload.id);

  const [list, withdrawals, summary] = await Promise.all([
    json('/api/transactions'),
    json('/api/withdrawals'),
    json('/api/summary?year=2026'),
  ]);
  const hasCredit = list.payload.some((entry) => entry.id === insertedIds[0] && entry.type === 'credit');
  const hasDebit = list.payload.some((entry) => entry.id === insertedIds[1] && entry.type === 'debit');
  const hasWithdrawal = withdrawals.payload.some((entry) => entry.id === insertedWithdrawalIds[0] && entry.amount === 30 && entry.withdrawnBy === 'API test operator');
  const keptLegacyWithdrawal = withdrawals.payload.some((entry) => entry.id === 1 && entry.date === '2026-01-02' && entry.amount === 25 && entry.withdrawnBy === '');
  if (!hasCredit || !hasDebit || !hasWithdrawal || !keptLegacyWithdrawal) throw new Error('Saved entries were missing or legacy withdrawal data was not preserved.');
  if (
    summary.payload.credits - before.payload.credits !== 173 ||
    summary.payload.debits - before.payload.debits !== 33 ||
    summary.payload.balance - before.payload.balance !== 140 ||
    summary.payload.cashBalance - before.payload.cashBalance !== 57 ||
    summary.payload.bankBalance - before.payload.bankBalance !== 83
  ) {
    throw new Error('Year summary did not reflect the test transactions and ATM withdrawal.');
  }

  for (const id of insertedIds) {
    const result = await json(`/api/transactions/${id}`, { method: 'DELETE' });
    if (!result.response.ok) throw new Error(`Delete failed for entry ${id}.`);
  }
  for (const id of insertedWithdrawalIds) {
    const result = await json(`/api/withdrawals/${id}`, { method: 'DELETE' });
    if (!result.response.ok) throw new Error(`Delete failed for ATM withdrawal ${id}.`);
  }

  const persistenceResult = await json('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'credit', name: 'Restart persistence check', date: '2026-12-13', amount: 1, paymentMode: 'Cash' }),
  });
  if (persistenceResult.response.status !== 201) throw new Error(`Persistence test entry failed: ${JSON.stringify(persistenceResult.payload)}`);
  const persistenceId = persistenceResult.payload.id;

  await stopServer(child);
  child = await startServer();
  const afterRestart = await json('/api/transactions');
  if (!afterRestart.payload.some((entry) => entry.id === persistenceId && entry.name === 'Restart persistence check')) {
    throw new Error('Ledger data did not persist after restarting the server.');
  }
  const removePersistenceEntry = await json(`/api/transactions/${persistenceId}`, { method: 'DELETE' });
  if (!removePersistenceEntry.response.ok) throw new Error('Could not remove the persistence test entry.');

  const afterCleanup = await json('/api/summary?year=2026');
  if (
    afterCleanup.payload.cashBalance !== before.payload.cashBalance ||
    afterCleanup.payload.bankBalance !== before.payload.bankBalance ||
    afterCleanup.payload.balance !== before.payload.balance
  ) {
    throw new Error('Cleanup did not restore the test database balances.');
  }

  await stopServer(child);
  child = await startServer(true);
  const protectedSession = await json('/api/auth');
  const blockedList = await json('/api/transactions');
  const wrongLogin = await json('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'wrong-password' }),
  });
  if (!protectedSession.payload.required || !protectedSession.payload.configured || protectedSession.payload.authenticated) {
    throw new Error('Protected mode did not require a sign-in.');
  }
  if (blockedList.response.status !== 401 || wrongLogin.response.status !== 401) {
    throw new Error('Unauthenticated requests were not rejected.');
  }

  const login = await json('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'test-admin-password' }),
  });
  const cookie = login.response.headers.get('set-cookie')?.split(';', 1)[0];
  if (login.response.status !== 200 || !cookie || !login.response.headers.get('set-cookie').includes('HttpOnly')) {
    throw new Error('Valid admin login did not create an HttpOnly session cookie.');
  }
  const authorizedList = await json('/api/transactions', { headers: { Cookie: cookie } });
  if (!authorizedList.response.ok) throw new Error('The session cookie did not authorize ledger access.');

  const logout = await json('/api/auth', { method: 'DELETE', headers: { Cookie: cookie } });
  const loggedOutSession = await json('/api/auth');
  if (!logout.response.ok || !logout.response.headers.get('set-cookie')?.includes('Max-Age=0') || loggedOutSession.payload.authenticated) {
    throw new Error('Logout did not clear the browser session cookie.');
  }
  console.log('API smoke test passed: CRUD, persistence, balances, and admin session protection.');
} finally {
  await stopServer(child);
  rmSync(testDirectory, { recursive: true, force: true });
}