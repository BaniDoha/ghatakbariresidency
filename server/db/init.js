import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { database, databasePath } from './connection.js';

export function initializeDatabase() {
  database.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
      name TEXT NOT NULL,
      transaction_date TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      payment_mode TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS transactions_date_idx ON transactions(transaction_date);
    CREATE TABLE IF NOT EXISTS atm_withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      withdrawal_date TEXT NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      details TEXT NOT NULL DEFAULT '',
      withdrawn_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS atm_withdrawals_date_idx ON atm_withdrawals(withdrawal_date);
  `);

  const withdrawalColumns = database.prepare('PRAGMA table_info(atm_withdrawals)').all();
  if (!withdrawalColumns.some((column) => column.name === 'withdrawn_by')) {
    database.exec("ALTER TABLE atm_withdrawals ADD COLUMN withdrawn_by TEXT NOT NULL DEFAULT ''");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  initializeDatabase();
  database.close();
  console.log(`Database initialized at ${databasePath}`);
}
