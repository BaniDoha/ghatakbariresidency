# Ghatakbari Society Ledger

React transaction-entry screens and Node.js API for the society's 2026 ledger. ATM withdrawals transfer funds from the bank balance to cash in hand without changing the overall ledger balance.

## Requirements

- Node.js 22.13 or newer (uses the built-in `node:sqlite` module)
- npm

## Run locally

```powershell
npm install
npm run dev
```

Open the Vite URL printed in the terminal. The development command starts the React app and API together. For a production-style local run, use `npm run build` followed by `npm start`; the server listens on port 3001 by default. Set `PORT` to change it.

By default, ledger data is stored locally in `server/data/society.sqlite`. To use a remote Turso database instead, configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the server environment. Keep the auth token in your hosting provider's secret settings; never commit it to source control. The workbook's member and payment-method choices are included in the entry form; historical spreadsheet rows are not imported.

Database connection settings are in `server/db/connection.js`, while the idempotent schema setup is in `server/db/init.js`. The API initializes missing tables on startup without deleting existing data. You can also run `npm run db:init` to create any missing tables manually in the configured database; it preserves existing records.

For local development with Turso, set the two environment variables in the same terminal before starting the server:

```powershell
$env:TURSO_DATABASE_URL = 'libsql://your-database.turso.io'
$env:TURSO_AUTH_TOKEN = 'your-rotated-token'
npm run dev
```
