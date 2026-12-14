import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const databasePath = process.env.LEDGER_DB_PATH
  ? resolve(root, process.env.LEDGER_DB_PATH)
  : join(root, 'server', 'data', 'society.sqlite');

mkdirSync(dirname(databasePath), { recursive: true });

export const database = new DatabaseSync(databasePath);
export { databasePath };
