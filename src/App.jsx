import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, IndianRupee, Landmark, Phone, Plus, Search, Trash2 } from 'lucide-react';
import LandingPage from './LandingPage.jsx';

const members = [
  'Mr. Harisadhan Ghosh (1A)', 'Mr. Sandip Sur (1B)', 'Mr. Brahmatosh Chatterjee (1C)',
  'Mr. Bhabani Sankar Biswas (2A)', 'Mr. Binoy Pal (2B)', 'Mr. Tirthotosh Chatterjee (2C)',
  'Mr. Subhratosh Chatterjee (3A)', 'Mr. Soumotosh Chatterjee (3B)', 'Mr. Mohitosh Chatterjee (3C)',
  'Mukheshji (4A)', 'Mr. Bilwatosh Chatterjee (4B)', 'Mr. Abhrotosh Chatterjee (4C)',
  'Mr. Shamik Saha (G1)', 'Mr. Arup Kumar Ray (G2)', 'Mrs. Pranita Chatterjee (G3)',
  'Mr. Subhabrata Paul (G4)', 'Mr. Shamik Saha (G5)', 'Saving Interest',
];
const debitCategories = ['[MISC]', '[SWEEPER]', 'LIFT AMC'];
const today = new Date().toISOString().slice(0, 10);
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const emptySummary = { credits: 0, debits: 0, cash: 0, online: 0, due: 0, cashBalance: 0, bankBalance: 0, count: 0, balance: 0 };
const screenFromHash = () => {
  const screen = window.location.hash.slice(1);
  return ['home', 'transactions', 'credit', 'debit', 'withdrawal'].includes(screen) ? screen : 'home';
};

async function request(path, options) {
  const response = await fetch(path, { credentials: 'same-origin', ...options });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.error || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

function App() {
  const [type, setType] = useState(screenFromHash);
  const [form, setForm] = useState({ date: today, name: '', amount: '', paymentMode: 'Online', details: '' });
  const [withdrawalForm, setWithdrawalForm] = useState({ date: today, amount: '', withdrawnBy: '' });
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [auth, setAuth] = useState({ checking: true, required: false, configured: false, authenticated: false });
  const [loginPassword, setLoginPassword] = useState('');

  async function refresh() {
    const [rows, withdrawalRows, totals] = await Promise.all([
      request('/api/transactions'),
      request('/api/withdrawals'),
      request(`/api/summary?year=${new Date().getFullYear()}`),
    ]);
    setTransactions(rows);
    setWithdrawals(withdrawalRows);
    setSummary({ ...emptySummary, ...totals });
  }

  useEffect(() => {
    request('/api/auth')
      .then((session) => setAuth({ ...session, checking: false }))
      .catch((loadError) => {
        setAuth({ checking: false, required: true, configured: false, authenticated: false });
        setError(loadError.message);
      });
    function syncTypeFromHash() {
      setType(screenFromHash());
    }
    window.addEventListener('hashchange', syncTypeFromHash);
    return () => window.removeEventListener('hashchange', syncTypeFromHash);
  }, []);

  useEffect(() => {
    if (auth.authenticated && type !== 'home') {
      refresh().catch((loadError) => {
        if (loadError.status === 401) {
          setAuth((current) => ({ ...current, authenticated: false }));
        }
        setError(loadError.message);
      });
    }
  }, [auth.authenticated, type]);

  function openScreen(nextType) {
    window.location.hash = nextType;
    setType(nextType);
    setForm((current) => ({
      ...current,
      name: '',
      paymentMode: nextType === 'credit' ? 'Online' : current.paymentMode === 'Due' ? 'Online' : current.paymentMode,
    }));
    setError('');
  }

  function navigateToSection(event, section) {
    event.preventDefault();
    setType('home');
    if (window.location.hash !== `#${section}`) window.location.hash = section;
    requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }));
  }

  async function signIn(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const session = await request('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword }),
      });
      setAuth((current) => ({ ...current, ...session, checking: false }));
      setLoginPassword('');
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    try {
      await request('/api/auth', { method: 'DELETE' });
      setAuth((current) => ({ ...current, authenticated: false }));
      setTransactions([]);
      setWithdrawals([]);
      setSummary(emptySummary);
      setError('');
    } catch (logoutError) {
      setError(logoutError.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, type }),
      });
      setForm((current) => ({ ...current, name: '', amount: '', details: '' }));
      setNotice(`${type === 'credit' ? 'Credit' : 'Debit'} saved to the ledger`);
      await refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function submitWithdrawal(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request('/api/withdrawals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withdrawalForm),
      });
      setWithdrawalForm((current) => ({ ...current, amount: '', withdrawnBy: '' }));
      setNotice('ATM withdrawal saved; bank and cash balances updated');
      await refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id) {
    try {
      await request(`/api/transactions?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refresh();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  async function removeWithdrawal(id) {
    try {
      await request(`/api/withdrawals?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refresh();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  const filteredTransactions = type === 'withdrawal'
    ? withdrawals
      .filter((entry) => `${entry.date} ${entry.withdrawnBy} ATM withdrawal`.toLowerCase().includes(search.toLowerCase()))
    : transactions.filter((entry) =>
      entry.type === type &&
      `${entry.name} ${entry.details} ${entry.paymentMode} ${entry.type}`.toLowerCase().includes(search.toLowerCase()),
    );

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="site-brand" href="#home" onClick={(event) => navigateToSection(event, 'home')}>
          <span className="site-brand-mark"><Landmark size={27} strokeWidth={1.7} /></span>
          <span className="site-brand-name"><strong>Ghatakbari</strong><em>Residency</em></span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a className={`site-nav-link ${type === 'home' && (!window.location.hash || window.location.hash === '#home') ? 'active' : ''}`} href="#home" onClick={(event) => navigateToSection(event, 'home')}>Home</a>
          <a className="site-nav-link" href="#about" onClick={(event) => navigateToSection(event, 'about')}>About Us</a>
          <a className="site-nav-link" href="#amenities" onClick={(event) => navigateToSection(event, 'amenities')}>Amenities</a>
          <a className="site-nav-link" href="#floor-plan" onClick={(event) => navigateToSection(event, 'floor-plan')}>Floor Plan</a>
          <a className="site-nav-link" href="#gallery" onClick={(event) => navigateToSection(event, 'gallery')}>Gallery</a>
          <a className="site-nav-link" href="#location" onClick={(event) => navigateToSection(event, 'location')}>Location</a>
          <a className="site-nav-link" href="#contact" onClick={(event) => navigateToSection(event, 'contact')}>Contact Us</a>
          <a className={`site-nav-link ${type !== 'home' ? 'active' : ''}`} href="#transactions" onClick={(event) => {
            event.preventDefault();
            openScreen('transactions');
          }}>Admin</a>
        </nav>
        {auth.required && auth.authenticated
          ? <button className="enquire-button sign-out-button" type="button" onClick={signOut}>Sign out</button>
          : <a className="enquire-button" href="#contact" onClick={(event) => navigateToSection(event, 'contact')}><Phone size={16} fill="currentColor" />Enquire Now</a>}
      </header>

      {type === 'home' ? <LandingPage /> : (
      <main className="main-content">
        <div className="page-content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">REPORTING YEAR 2026</p>
              <h1>{type === 'transactions' ? 'Transactions' : type === 'credit' ? 'Credit entries' : type === 'debit' ? 'Debit entries' : 'ATM withdrawal'}</h1>
              <p className="page-subtitle">{type === 'transactions' ? 'Manage society credits, expenses, and withdrawals.' : type === 'credit' ? 'Record society income and member receipts.' : type === 'debit' ? 'Record society expenses and payments.' : 'Move funds from the bank account to cash in hand.'}</p>
            </div>
            <div className="date-stamp"><span>TODAY</span><strong>{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}</strong></div>
          </section>

          {auth.authenticated ? (
            <>
          <section className="summary-strip" aria-label="Current year totals">
            <div className="summary-item balance-summary"><span>NET BALANCE</span><strong>{money.format(summary.balance)}</strong><small>Credits less debits</small></div>
            <div className="summary-item cash-summary"><span>CASH IN HAND</span><strong>{money.format(summary.cashBalance)}</strong><small>Cash credits less expenses, plus withdrawals</small></div>
            <div className="summary-item bank-summary"><span>BANK ACCOUNT</span><strong>{money.format(summary.bankBalance)}</strong><small>Online credits less expenses and withdrawals</small></div>
            <div className="summary-item"><span>TOTAL CREDIT</span><strong>{money.format(summary.credits)}</strong><small>{money.format(summary.online)} online · {money.format(summary.cash)} cash</small></div>
            <div className="summary-item"><span>TOTAL DEBIT</span><strong>{money.format(summary.debits)}</strong><small>Recorded expenses</small></div>
            <div className="summary-item due-summary"><span>CREDIT DUE</span><strong>{money.format(summary.due)}</strong><small>Pending collection</small></div>
          </section>

          {type === 'transactions' ? (
            <section className="transactions-hub">
              <div className="transactions-hub-heading">
                <p className="eyebrow">ADMIN MENU</p>
                <h2>Manage the society ledger</h2>
                <p>Choose an entry type to view or record transactions.</p>
              </div>
              <div className="landing-actions" aria-label="Ledger actions">
                <button className="landing-action" type="button" onClick={() => openScreen('credit')}>
                  <span className="landing-action-icon credit"><ArrowDownLeft size={18} /></span>
                  <span><strong>Credit entries</strong><small>Member payments and society income</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('debit')}>
                  <span className="landing-action-icon debit"><ArrowUpRight size={18} /></span>
                  <span><strong>Debit entries</strong><small>Society expenses and payments</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('withdrawal')}>
                  <span className="landing-action-icon withdrawal"><IndianRupee size={18} /></span>
                  <span><strong>ATM withdrawal</strong><small>Move funds from bank to cash</small></span>
                </button>
              </div>
            </section>
          ) : (
            <>
          <section className="entry-panel">
            <div className="panel-heading">
              <div><h2>{type === 'withdrawal' ? 'Record ATM withdrawal' : `New ${type} entry`}</h2><p>{type === 'credit' ? 'Add a society receipt or member payment' : type === 'debit' ? 'Add a society expense or payment' : 'This transfer reduces the bank balance and adds to cash in hand.'}</p></div>
              <div className={`screen-type-badge ${type}`}>{type === 'credit' ? <ArrowDownLeft size={16} /> : type === 'debit' ? <ArrowUpRight size={16} /> : <IndianRupee size={16} />}{type === 'credit' ? 'Credit' : type === 'debit' ? 'Debit' : 'Transfer'}</div>
            </div>

            {type === 'withdrawal' ? (
              <form onSubmit={submitWithdrawal}>
                <div className="withdrawal-form-grid">
                  <label className="field"><span>Date</span><input type="date" value={withdrawalForm.date} onChange={(event) => setWithdrawalForm({ ...withdrawalForm, date: event.target.value })} required /></label>
                  <label className="field"><span>Withdrawal amount</span><div className="amount-input"><IndianRupee size={16} /><input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={withdrawalForm.amount} onChange={(event) => setWithdrawalForm({ ...withdrawalForm, amount: event.target.value })} required /></div></label>
                  <label className="field"><span>Withdrawal by <em>Optional</em></span><input value={withdrawalForm.withdrawnBy} onChange={(event) => setWithdrawalForm({ ...withdrawalForm, withdrawnBy: event.target.value })} placeholder="Name of person who withdrew" /></label>
                </div>
                <div className="form-footer">
                  <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : <span>Bank balance decreases; cash in hand increases by the same amount.</span>}</p>
                  <button className="save-button" type="submit" disabled={saving}><Plus size={16} />{saving ? 'Saving…' : 'Record withdrawal'}</button>
                </div>
              </form>
            ) : (
              <form onSubmit={submit}>
                <div className="form-grid">
                  <label className="field"><span>Date</span><input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
                  <label className="field"><span>{type === 'credit' ? 'Member / income source' : 'Particulars'}</span>
                    {type === 'credit' ? <select value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required><option value="" disabled>Select member or source</option>{members.map((member) => <option key={member}>{member}</option>)}</select> : <input list="debit-categories" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. LIFT AMC" required />}
                    <datalist id="debit-categories">{debitCategories.map((category) => <option key={category} value={category} />)}</datalist>
                  </label>
                  <label className="field amount-field"><span>Amount</span><div className="amount-input"><IndianRupee size={16} /><input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></div></label>
                  <fieldset className="field mode-field"><legend>{type === 'credit' ? 'Received by' : 'Paid by'}</legend><div className="mode-options">{(type === 'credit' ? ['Online', 'Cash', 'Due'] : ['Online', 'Cash']).map((mode) => <button type="button" key={mode} className={form.paymentMode === mode ? 'mode-option chosen' : 'mode-option'} onClick={() => setForm({ ...form, paymentMode: mode })}>{mode}</button>)}</div></fieldset>
                  <label className="field details-field"><span>Details <em>Optional</em></span><input value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })} placeholder={type === 'credit' ? 'Reference, month or note' : 'What was this expense for?'} /></label>
                </div>
                <div className="form-footer">
                  <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : <span>Entries are saved to this device’s ledger.</span>}</p>
                  <button className="save-button" type="submit" disabled={saving}><Plus size={16} />{saving ? 'Saving…' : `Save ${type}`}</button>
                </div>
              </form>
            )}
          </section>

          <section className="ledger-section">
            <div className="ledger-heading">
              <div><h2>{type === 'withdrawal' ? 'Recent ATM withdrawals' : 'Recent entries'}</h2><span className="entry-count">{filteredTransactions.length} {filteredTransactions.length === 1 ? 'entry' : 'entries'}</span></div>
              <label className="search-box"><Search size={16} /><input aria-label="Search transactions" placeholder="Search entries" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th>{type === 'withdrawal' ? <><th>Withdrawal by</th><th className="amount-cell">Amount withdrawn</th></> : <><th>Particulars</th><th>Type</th><th>Method</th><th>Details</th><th className="amount-cell">Amount</th></>}<th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {filteredTransactions.length ? filteredTransactions.map((entry) => type === 'withdrawal' ? (
                    <tr key={entry.id}>
                      <td className="date-cell">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                      <td className="particular-cell">{entry.withdrawnBy || '—'}</td>
                      <td className="amount-cell debit">{money.format(entry.amount)}</td>
                      <td><button className="delete-button" type="button" title="Delete withdrawal" onClick={() => removeWithdrawal(entry.id)}><Trash2 size={15} /></button></td>
                    </tr>
                  ) : (
                    <tr key={entry.id}>
                      <td className="date-cell">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                      <td className="particular-cell">{entry.name}</td>
                      <td><span className={`type-tag ${entry.type}`}>{entry.type === 'credit' ? 'Credit' : 'Debit'}</span></td>
                      <td>{entry.paymentMode}</td><td className="details-cell">{entry.details || '—'}</td>
                      <td className={`amount-cell ${entry.type}`}>{entry.type === 'credit' ? '+' : '−'}{money.format(entry.amount)}</td>
                      <td><button className="delete-button" type="button" title="Delete entry" onClick={() => removeEntry(entry.id)}><Trash2 size={15} /></button></td>
                    </tr>
                  )) : <tr><td className="empty-state" colSpan={type === 'withdrawal' ? 4 : 7}><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : type === 'withdrawal' ? 'No withdrawals recorded yet' : 'No entries recorded yet'}</strong><span>{search ? 'Try another search.' : type === 'withdrawal' ? 'Recorded ATM withdrawals will appear here.' : 'Your saved credits and debits will appear here.'}</span></td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footnote"><span><span className="live-dot" />Live ledger</span><span>Showing latest {Math.min(filteredTransactions.length, 100)} entries</span></div>
          </section>
            </>
          )}
          <footer className="page-footer"><span><Landmark size={14} /> Ghatakbari Residency</span><span>Amounts in Indian rupees (INR)</span></footer>
            </>
          ) : (
            <section className="entry-panel admin-login">
              <div className="panel-heading">
                <div><h2>Admin sign-in</h2><p>Sign in to view and manage society ledger records.</p></div>
              </div>
              {auth.checking ? <p role="status">Checking admin access…</p> : !auth.configured ? (
                <p className="error-message" role="alert">Admin access is not configured on the server. Set the required environment variables before using the ledger.</p>
              ) : (
                <form onSubmit={signIn}>
                  <label className="field"><span>Admin password</span><input type="password" autoComplete="current-password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} required /></label>
                  <div className="form-footer">
                    <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : <span>Access is protected by a secure server session.</span>}</p>
                    <button className="save-button" type="submit" disabled={saving}>{saving ? 'Signing in…' : 'Sign in'}</button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      </main>
      )}
    </div>
  );
}

export default App;