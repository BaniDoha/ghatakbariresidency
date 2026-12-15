import { executeTransaction, get } from './connection.js';

const residents = [
  ['Mr. Harisadhan Ghosh', '1A', 560],
  ['Mr. Sandip Sur', '1B', 520],
  ['Mr. Brahmatosh Chatterjee', '1C', 860],
  ['Mr. Bhabani Sankar Biswas', '2A', 840],
  ['Mr. Binoy Pal', '2B', 530],
  ['Mr. Tirthotosh Chatterjee', '2C', 500],
  ['Mr. Subhratosh Chatterjee', '3A', 500],
  ['Mr. Soumotosh Chatterjee', '3B', 700],
  ['Mr. Mohitosh Chatterjee', '3C', 860],
  ['Mr. Mukesh', '4A', 370],
  ['Mr. Bilwatosh Chatterjee', '4B', 790],
  ['Mr. Abhrotosh Chatterjee', '4C', 860],
  ['Mr. Shamik Saha', 'G1', 660],
  ['Mr. Arup Kumar Ray', 'G2', 630],
  ['Mrs. Pranita Chatterjee', 'G3', 300],
  ['Mr. Subhabrata Paul', 'G4', 600],
  ['Mr. Shamik Saha', 'G5', 640],
];

const creditRows = [
  ['January', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Cash'], [500,'Cash'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], null, [600,'Online'], null],
  ['February', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Cash'], [500,'Cash'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], null, [600,'Online'], null],
  ['March', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Online'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Online'], [300,'Online'], [600,'Online'], null],
  ['April', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Online'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['May', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['June', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Online'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['July', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['August', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['September', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['October', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['November', [560,'Online'], [520,'Online'], [860,'Online'], [840,'Online'], [530,'Online'], [500,'Online'], [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, [630,'Cash'], [300,'Online'], [600,'Online'], null],
  ['December', [560,'Online'], [520,'Online'], [860,'Online'], null, [530,'Online'], null, [500,'Cash'], [700,'Online'], [860,'Online'], [370,'Online'], [790,'Online'], [860,'Online'], null, null, null, [600,'Online'], null],
];

const interestRows = [
  ['January', 22],
  ['May', 67],
  ['August', 123],
  ['November', 125],
];

const debitRows = [
  ['January', '[MISC]', 200, 'Online', 'Cleaning items'],
  ['January', '[SWEEPER]', 3500, 'Cash', ''],
  ['January', '[MISC]', 199, 'Online', 'Phone recharge'],
  ['January', '[MISC]', 17.8, 'Online', 'Account SMSCharge'],
  ['February', 'LIFT AMC', 6000, 'Cash', 'Lift Maintenance'],
  ['February', '[SWEEPER]', 3500, 'Cash', ''],
  ['February', '[MISC]', 120, 'Online', 'Postar print'],
  ['February', '[MISC]', 197, 'Online', 'Phone recharge'],
  ['March', '[SWEEPER]', 3500, 'Cash', ''],
  ['March', '[SWEEPER]', 500, 'Cash', 'Advance'],
  ['March', '[MISC]', 165, 'Online', 'Sweepers items mop, detergent etc'],
  ['April', '[MISC]', 30, 'Online', 'Light in ground floor'],
  ['April', '[SWEEPER]', 3000, 'Cash', 'Ashok Payment'],
  ['April', '[MISC]', 11.8, 'Online', 'Bank SMS charge'],
  ['April', '[MISC]', 1999, 'Online', 'Phone recharge for 330 days'],
  ['May', '[MISC]', 2500, 'Online', 'Drain cleanings'],
  ['May', '[SWEEPER]', 3500, 'Cash', 'Ashok'],
  ['June', '[SWEEPER]', 3500, 'Cash', ''],
  ['June', '[MISC]', 760, 'Cash', 'Fix in the pipeline filter'],
  ['June', '[MISC]', 240, 'Cash', 'Sweeper items'],
  ['July', '[SWEEPER]', 3500, 'Cash', ''],
  ['July', '[MISC]', 1900, 'Online', 'Electric box door cut expense'],
  ['July', '[MISC]', 4964, 'Cash', 'Water pump fix and grill cut, electric fittings'],
  ['July', '[MISC]', 36, 'Cash', 'Transfer to bank account'],
  ['August', '[SWEEPER]', 3500, 'Cash', ''],
  ['June', '[MISC]', 1000, 'Online', 'New tap for sweeper'],
  ['August', 'LIFT AMC', 6000, 'Cash', ''],
  ['August', '[MISC]', 105, 'Online', 'Sweeper items'],
  ['September', '[MISC]', 3500, 'Cash', ''],
  ['September', '[MISC]', 4500, 'Online', 'Masonry works'],
  ['October', '[SWEEPER]', 5000, 'Cash', 'Asok salary and bonus'],
  ['October', '[SWEEPER]', 2000, 'Cash', 'Asok salary and bonus'],
  ['November', '[SWEEPER]', 3500, 'Cash', ''],
  ['October', '[MISC]', 17.7, 'Online', 'Sms charges'],
  ['November', '[MISC]', 750, 'Cash', 'Pith replacement'],
  ['November', '[SWEEPER]', 1500, 'Cash', 'Asok Advance'],
  ['December', '[SWEEPER]', 2000, 'Cash', 'Asok salary'],
];

const withdrawalRows = [
  ['January', 'Harry', 1000, ''],
  ['February', 'Harry', 7000, ''],
  ['March', 'Harry', 3500, ''],
  ['March', 'Online', 80, 'Online transfer to fing for cash in hand deficit'],
  ['April', 'Harry', 3000, ''],
  ['May', 'Harry', 3500, ''],
  ['June', 'Harry', 4500, ''],
  ['July', 'Harry', 2500, ''],
  ['July', 'Harry', 5000, ''],
  ['August', 'Harry', 2500, ''],
  ['August', 'Harry', 6000, ''],
  ['September', 'Harry', 2500, ''],
  ['October', 'Harry', 5000, 'Asok salary and bonus'],
  ['October', 'Harry', 2000, 'Asok salary and bonus'],
  ['November', 'Harry', 3500, 'Asoke salary'],
  ['December', 'Harry', 2000, 'Asoke salary'],
];

const monthNumbers = {
  January: '01', February: '02', March: '03', April: '04', May: '05', June: '06',
  July: '07', August: '08', September: '09', October: '10', November: '11', December: '12',
};

function monthEnd(month) {
  const monthNumber = Number(monthNumbers[month]);
  return `2026-${monthNumbers[month]}-${new Date(2026, monthNumber, 0).getDate()}`;
}

function transactionStatements() {
  const statements = [];
  for (const [month, ...payments] of creditRows) {
    for (const [index, payment] of payments.entries()) {
      if (!payment) continue;
      const [amount, paymentMode] = payment;
      const [name, flatNumber] = residents[index];
      statements.push({
        sql: `INSERT INTO transactions (type, name, transaction_date, amount, payment_mode, details)
          VALUES ('credit', ?, ?, ?, ?, ?)`,
        args: [`${name} (${flatNumber})`, monthEnd(month), amount, paymentMode, `${month} 2026 contribution`],
      });
    }
  }
  for (const [month, amount] of interestRows) {
    statements.push({
      sql: `INSERT INTO transactions (type, name, transaction_date, amount, payment_mode, details)
        VALUES ('credit', 'Saving Interest', ?, ?, 'Online', ?)`,
      args: [monthEnd(month), amount, `${month} 2026 savings interest`],
    });
  }
  for (const [month, name, amount, paymentMode, details] of debitRows) {
    statements.push({
      sql: `INSERT INTO transactions (type, name, transaction_date, amount, payment_mode, details)
        VALUES ('debit', ?, ?, ?, ?, ?)`,
      args: [name, monthEnd(month), amount, paymentMode, details],
    });
  }
  for (const [month, withdrawnBy, amount, details] of withdrawalRows) {
    statements.push({
      sql: `INSERT INTO atm_withdrawals (withdrawal_date, amount, details, withdrawn_by)
        VALUES (?, ?, ?, ?)`,
      args: [monthEnd(month), amount, details, withdrawnBy],
    });
  }
  return statements;
}

export async function seedDatabaseIfEmpty() {
  const transactionCount = await get('SELECT COUNT(*) AS count FROM transactions');
  const withdrawalCount = await get('SELECT COUNT(*) AS count FROM atm_withdrawals');
  if (transactionCount.count || withdrawalCount.count) return false;

  await executeTransaction([
    ...transactionStatements(),
    {
      sql: `INSERT OR IGNORE INTO account_balances (year, bank_balance, cash_balance)
        VALUES (2025, 3168, 1100)`,
    },
    {
      sql: `INSERT OR IGNORE INTO account_balances (year, bank_balance, cash_balance, bank_adjustment)
        VALUES (2026, 0, 0, -6721)`,
    },
  ]);
  return true;
}

export async function resetAndSeedDatabase() {
  await executeTransaction([
    { sql: 'DELETE FROM transactions' },
    { sql: 'DELETE FROM atm_withdrawals' },
    { sql: 'DELETE FROM account_balances' },
    ...transactionStatements(),
    {
      sql: `INSERT INTO account_balances (year, bank_balance, cash_balance)
        VALUES (2025, 3168, 1100)`,
    },
    {
      sql: `INSERT INTO account_balances (year, bank_balance, cash_balance, bank_adjustment)
        VALUES (2026, 0, 0, -6721)`,
    },
  ]);
}

