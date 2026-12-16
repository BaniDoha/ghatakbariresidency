import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, closeDatabase, databasePath, executeBatch, run, usingTurso } from './connection.js';
import { seedDatabaseIfEmpty } from './seed.js';

export async function initializeDatabase() {
  await executeBatch([
    `CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
      name TEXT NOT NULL,
      transaction_date TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      payment_mode TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    'CREATE INDEX IF NOT EXISTS transactions_date_idx ON transactions(transaction_date)',
    `CREATE TABLE IF NOT EXISTS atm_withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      withdrawal_date TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      details TEXT NOT NULL DEFAULT '',
      withdrawn_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    'CREATE INDEX IF NOT EXISTS atm_withdrawals_date_idx ON atm_withdrawals(withdrawal_date)',
    `CREATE TABLE IF NOT EXISTS residents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      flat_number TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      payable_amount REAL NOT NULL DEFAULT 0 CHECK (payable_amount >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(flat_number),
      UNIQUE(phone)
    )`,
    'CREATE INDEX IF NOT EXISTS residents_name_idx ON residents(name)',
    `CREATE TABLE IF NOT EXISTS account_balances (
      year INTEGER PRIMARY KEY,
      bank_balance REAL NOT NULL DEFAULT 0,
      cash_balance REAL NOT NULL DEFAULT 0,
      bank_adjustment REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_name TEXT NOT NULL,
      surname TEXT NOT NULL,
      mobile TEXT NOT NULL,
      user_id TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('admin', 'resident')),
      access_tab TEXT NOT NULL CHECK (access_tab IN ('Ledger', 'Report')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      approved_at TEXT,
      UNIQUE(mobile)
    )`,
    'CREATE INDEX IF NOT EXISTS users_status_idx ON users(status)',
  ]);

  const withdrawalColumns = await all('PRAGMA table_info(atm_withdrawals)');
  if (!withdrawalColumns.some((column) => column.name === 'withdrawn_by')) {
    await run("ALTER TABLE atm_withdrawals ADD COLUMN withdrawn_by TEXT NOT NULL DEFAULT ''");
  }
  const residentColumns = await all('PRAGMA table_info(residents)');
  if (!residentColumns.some((column) => column.name === 'payable_amount')) {
    await run('ALTER TABLE residents ADD COLUMN payable_amount REAL NOT NULL DEFAULT 0 CHECK (payable_amount >= 0)');
  }
  const balanceColumns = await all('PRAGMA table_info(account_balances)');
  if (!balanceColumns.some((column) => column.name === 'bank_adjustment')) {
    await run('ALTER TABLE account_balances ADD COLUMN bank_adjustment REAL NOT NULL DEFAULT 0');
  }

  await seedDatabaseIfEmpty();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await initializeDatabase();
    console.log(usingTurso ? 'Turso database initialized.' : `Database initialized at ${databasePath}`);
  } finally {
    await closeDatabase();
  }
}
