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

On the first deployment, `npm run db:init` seeds an empty database with the 2026 transactions from `Society_Audit_Report_2026.xlsx`, excluding unpaid `Due` entries, and records the 2025 closing balances. The account report contains a ₹6,721 bank reconciliation adjustment for entries that appear in the transaction report but are excluded from its bank collection totals; this is stored explicitly in `account_balances`. Existing transaction data is never overwritten by initialization. To explicitly reset local or configured database transaction data and restore the workbook seed, run `npm run db:reset`. This command deletes existing transactions, ATM withdrawals, and opening balances; it does not delete resident records.

For local development with Turso, set the two environment variables in the same terminal before starting the server:

```powershell
$env:TURSO_DATABASE_URL = 'libsql://your-database.turso.io'
$env:TURSO_AUTH_TOKEN = 'your-rotated-token'
npm run dev
```

Alternatively, create `.env.local` in the project root using dotenv syntax:

```dotenv
TURSO_DATABASE_URL=libsql://your-database.turso.io
TURSO_AUTH_TOKEN=your-rotated-token
```

Then reset and seed the configured Turso database with:

```powershell
node --env-file=.env.local server/db/reset.js
```

This command deletes existing transactions, ATM withdrawals, and opening balances before restoring the workbook seed. It does not delete resident records. Do not commit `.env.local` or paste a real auth token into documentation.

## Deploy to Vercel

Import this GitHub repository as a Vercel project. The project uses `npm run build` and publishes `dist`; API functions are in `api/`.

Add these server-side environment variables in Vercel Project Settings:

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `LEDGER_ADMIN_PASSWORD`
- `LEDGER_SESSION_SECRET`

Use a newly rotated Turso token, a strong admin password, and a random session secret. Keep all four values out of Git and do not prefix them with `VITE_`. The administrator login prompts for the password; the server issues an HttpOnly session cookie. The Vercel API refuses to use local SQLite or serve ledger data if the remote database or authentication settings are missing.

Residents can register with their name, surname, and mobile number. Registration creates a pending account and a generated user ID; an administrator approves it from the **Approvals** screen and assigns either the `resident` or `admin` role. Residents can sign in with their user ID, name, surname, and mobile number and see the **Report** menu. Administrators see the **Ledger** and **Approvals** menus.

Set Vercel's Node.js version to 22.x or newer. Generate a session secret locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Vercel deploys the current `main` branch automatically after the first import. Local development continues to use SQLite by default and does not require sign-in.
