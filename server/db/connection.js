import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const databasePath = process.env.LEDGER_DB_PATH
  ? resolve(root, process.env.LEDGER_DB_PATH)
  : join(root, 'server', 'data', 'society.sqlite');
const tursoUrl = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (process.env.VERCEL && !tursoUrl) {
  throw new Error('TURSO_DATABASE_URL is required for Vercel deployments.');
}
if (tursoUrl && !authToken) {
  throw new Error('TURSO_AUTH_TOKEN is required when TURSO_DATABASE_URL is set.');
}

export const usingTurso = Boolean(tursoUrl);
let localDatabase;
let tursoClient;

if (usingTurso) {
  tursoClient = createClient({ url: tursoUrl, authToken });
} else {
  mkdirSync(dirname(databasePath), { recursive: true });
  localDatabase = new DatabaseSync(databasePath);
}

function normalizeValue(value) {
  return typeof value === 'bigint' ? Number(value) : value;
}

function normalizeRows(result) {
  return result.rows.map((row) => Object.fromEntries(
    result.columns.map((name, index) => [name, normalizeValue(row[name] ?? row[index])]),
  ));
}

export async function all(sql, args = []) {
  if (tursoClient) {
    const result = await tursoClient.execute({ sql, args });
    return normalizeRows(result);
  }
  return localDatabase.prepare(sql).all(...args);
}

export async function get(sql, args = []) {
  if (tursoClient) {
    const result = await tursoClient.execute({ sql, args });
    return normalizeRows(result)[0];
  }
  return localDatabase.prepare(sql).get(...args);
}

export async function run(sql, args = []) {
  if (tursoClient) {
    const result = await tursoClient.execute({ sql, args });
    return {
      changes: Number(result.rowsAffected),
      lastInsertRowid: normalizeValue(result.lastInsertRowid),
    };
  }
  const result = localDatabase.prepare(sql).run(...args);
  return {
    changes: Number(result.changes),
    lastInsertRowid: normalizeValue(result.lastInsertRowid),
  };
}

export async function executeBatch(statements) {
  if (tursoClient) {
    await tursoClient.batch(statements.map((sql) => ({ sql })), 'write');
    return;
  }
  localDatabase.exec(statements.join(';\n'));
}

export async function executeTransaction(statements) {
  if (tursoClient) {
    await tursoClient.batch(statements.map(({ sql, args = [] }) => ({ sql, args })), 'write');
    return;
  }
  localDatabase.exec('BEGIN');
  try {
    for (const { sql, args = [] } of statements) {
      localDatabase.prepare(sql).run(...args);
    }
    localDatabase.exec('COMMIT');
  } catch (error) {
    localDatabase.exec('ROLLBACK');
    throw error;
  }
}

export async function closeDatabase() {
  if (tursoClient) {
    await tursoClient.close();
  } else {
    localDatabase.close();
  }
}
