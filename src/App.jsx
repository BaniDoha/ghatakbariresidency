import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, Check, ChevronDown, IndianRupee, Landmark, Pencil, Plus, Search, Smartphone, Trash2, UserPlus, Users, Wallet } from 'lucide-react';
import LandingPage from './LandingPage.jsx';

const debitCategories = ['[MISC]', '[SWEEPER]', 'LIFT AMC'];
const designCredit = 'DohaSoha TechLabs';
const today = new Date().toISOString().slice(0, 10);
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const emptySummary = { credits: 0, debits: 0, cash: 0, online: 0, cashBalance: 0, bankBalance: 0, count: 0, balance: 0 };
const payableAmount = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const reportScreens = {
  'report-cash-balance': {
    title: 'Cash balance in hand',
    subtitle: 'Month-wise cash in hand at the end of every month.',
    columns: [
      { label: 'Opening balance', value: (row) => row.openingCash },
      { label: 'Cash collection', value: (row) => row.cashCollection, tone: 'credit' },
      { label: 'Cash expenses', value: (row) => row.cashExpenses, tone: 'debit' },
      { label: 'ATM withdrawals', value: (row) => row.withdrawals, tone: 'credit' },
      { label: 'Closing balance', value: (row) => row.closingCash, strong: true },
    ],
  },
  'report-bank-balance': {
    title: 'Bank balance',
    subtitle: 'Month-wise bank account balance at the end of every month.',
    columns: [
      { label: 'Opening balance', value: (row) => row.openingBank },
      { label: 'Online collection', value: (row) => row.onlineCollection, tone: 'credit' },
      { label: 'Online expenses', value: (row) => row.onlineExpenses, tone: 'debit' },
      { label: 'ATM withdrawals', value: (row) => row.withdrawals, tone: 'debit' },
      { label: 'Closing balance', value: (row) => row.closingBank, strong: true },
    ],
  },
  'report-online-collection': {
    title: 'Online collection',
    subtitle: 'Month-wise society receipts received online.',
    columns: [{ label: 'Online collection', value: (row) => row.onlineCollection, tone: 'credit', strong: true }],
  },
  'report-cash-collection': {
    title: 'Cash collection',
    subtitle: 'Month-wise society receipts received in cash.',
    columns: [{ label: 'Cash collection', value: (row) => row.cashCollection, tone: 'credit', strong: true }],
  },
};
const screenFromHash = () => {
  const screen = window.location.hash.slice(1);
  return ['home', 'transactions', 'credit', 'debit', 'withdrawal', 'residents', 'reports', 'report-pending', ...Object.keys(reportScreens)].includes(screen) ? screen : 'home';
};

<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2950657061644791"
     crossorigin="anonymous"></script>
     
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

function CreditMarquee({ slim = false }) {
  return (
    <div className={`credit-marquee${slim ? ' slim' : ''}`} role={slim ? undefined : 'contentinfo'} aria-hidden={slim || undefined}>
      <div className="credit-marquee-track">
        {[0, 1].map((group) => (
          <div className="credit-marquee-group" key={group}>
            {Array.from({ length: 4 }, (_, index) => (
              <span className="credit-item" key={index} style={{ '--i': index }}>
                <span className="credit-lead">Designed &amp; Developed:</span>
                <strong className="credit-name">{designCredit}</strong>
                <i className="credit-star">✦</i>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [type, setType] = useState(screenFromHash);
  const [reportingYear, setReportingYear] = useState(2026);
  const [form, setForm] = useState({ date: today, name: '', amount: '', paymentMode: 'Online', details: '' });
  const [withdrawalForm, setWithdrawalForm] = useState({ date: today, amount: '', withdrawnBy: '' });
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [residents, setResidents] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [report, setReport] = useState(null);
  const [pendingMonth, setPendingMonth] = useState(new Date().getMonth() + 1);
  const [residentForm, setResidentForm] = useState({ name: '', flatNumber: '', phone: '', email: '', payableAmount: '' });
  const [editingResidentId, setEditingResidentId] = useState(null);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [auth, setAuth] = useState({ checking: true, required: false, configured: false, authenticated: false });
  const [loginPassword, setLoginPassword] = useState('');

  async function refresh() {
    const [rows, withdrawalRows, totals] = await Promise.all([
      request(`/api/transactions?year=${reportingYear}`),
      request(`/api/withdrawals?year=${reportingYear}`),
      request(`/api/summary?year=${reportingYear}`),
    ]);
    setTransactions(rows);
    setWithdrawals(withdrawalRows);
    setSummary({ ...emptySummary, ...totals });
  }

  async function refreshReport() {
    setReport(await request(`/api/reports?year=${reportingYear}`));
  }

  async function refreshResidents() {
    setResidents(await request('/api/residents'));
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
    if (auth.authenticated && reportScreens[type]) {
      refreshReport().catch((loadError) => {
        if (loadError.status === 401) {
          setAuth((current) => ({ ...current, authenticated: false }));
        }
        setError(loadError.message);
      });
    }
    if (auth.authenticated && type !== 'home' && type !== 'reports' && !reportScreens[type]) {
      refreshResidents().catch((loadError) => setError(loadError.message));
    }
    if (auth.authenticated && type !== 'home' && type !== 'residents' && type !== 'reports' && !reportScreens[type]) {
      refresh().catch((loadError) => {
        if (loadError.status === 401) {
          setAuth((current) => ({ ...current, authenticated: false }));
        }
        setError(loadError.message);
      });
    }
  }, [auth.authenticated, reportingYear, type]);

  function openScreen(nextType) {
    window.location.hash = nextType;
    setType(nextType);
    setForm((current) => ({
      ...current,
      name: '',
      paymentMode: nextType === 'credit' ? 'Online' : current.paymentMode,
    }));
    setError('');
  }

  function changeReportingYear(year) {
    const nextYear = Number(year);
    setReportingYear(nextYear);
    setForm((current) => ({
      ...current,
      date: `${nextYear}-${current.date.slice(5)}`,
    }));
    setWithdrawalForm((current) => ({
      ...current,
      date: `${nextYear}-${current.date.slice(5)}`,
    }));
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
      setReport(null);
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

  async function saveResident(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request('/api/residents', {
        method: editingResidentId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingResidentId ? { ...residentForm, id: editingResidentId } : residentForm),
      });
      setResidentForm({ name: '', flatNumber: '', phone: '', email: '', payableAmount: '' });
      setEditingResidentId(null);
      setNotice(editingResidentId ? 'Resident updated successfully.' : 'Resident registered successfully.');
      await refreshResidents();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  function editResident(resident) {
    setResidentForm({
      name: resident.name,
      flatNumber: resident.flatNumber,
      phone: resident.phone,
      email: resident.email,
      payableAmount: payableAmount(resident.payableAmount),
    });
    setEditingResidentId(resident.id);
    setError('');
    setNotice('');
    document.getElementById('resident-entry-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelResidentEdit() {
    setResidentForm({ name: '', flatNumber: '', phone: '', email: '', payableAmount: '' });
    setEditingResidentId(null);
    setError('');
    setNotice('');
  }

  async function removeResident(id) {
    try {
      await request(`/api/residents?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await refreshResidents();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  function selectResidentMember(value) {
    const resident = residents.find((entry) => `${entry.name} (${entry.flatNumber})` === value);
    setForm((current) => ({
      ...current,
      name: value,
      amount: resident ? String(payableAmount(resident.payableAmount)) : current.amount,
    }));
  }

  const reportConfig = reportScreens[type];
  const isReportScreen = type === 'reports' || type === 'report-pending' || Boolean(reportConfig);
  const pendingDueDate = `${reportingYear}-${String(pendingMonth).padStart(2, '0')}-10`;
  const pendingOverdue = today > pendingDueDate;
  const pendingRows = type === 'report-pending'
    ? residents.map((resident) => {
      const flatTag = `(${resident.flatNumber})`.toLowerCase();
      const paid = transactions
        .filter((entry) => entry.type === 'credit' && Number(entry.date.slice(5, 7)) === pendingMonth)
        .filter((entry) => {
          const name = entry.name.trim().toLowerCase();
          return name.includes(flatTag) || name === resident.name.trim().toLowerCase();
        })
        .reduce((total, entry) => total + Number(entry.amount), 0);
      const due = payableAmount(resident.payableAmount);
      return { resident, due, paid, pending: Math.max(due - paid, 0) };
    }).filter((row) => row.due > 0 && row.pending > 0)
    : [];
  const pendingTotal = pendingRows.reduce((total, row) => total + row.pending, 0);
  const pageTitle = type === 'report-pending' ? 'Pending maintenance' : reportConfig ? reportConfig.title : type === 'reports' ? 'Reports' : type === 'transactions' ? 'Transactions' : type === 'credit' ? 'Credit entries' : type === 'debit' ? 'Debit entries' : type === 'withdrawal' ? 'ATM withdrawal' : 'Residents';
  const pageSubtitle = type === 'report-pending' ? 'Residents who have not paid their maintenance for the month (due by the 10th).' : reportConfig ? reportConfig.subtitle : type === 'reports' ? 'Month-wise cash, bank and collection reports.' : type === 'transactions' ? 'Manage society credits, expenses, and withdrawals.' : type === 'credit' ? 'Record society income and member receipts.' : type === 'debit' ? 'Record society expenses and payments.' : type === 'withdrawal' ? 'Move funds from the bank account to cash in hand.' : 'Register residents and maintain the society directory.';
  const filteredTransactions = type === 'withdrawal'
    ? withdrawals
      .filter((entry) => `${entry.date} ${entry.withdrawnBy} ATM withdrawal`.toLowerCase().includes(search.toLowerCase()))
    : transactions.filter((entry) =>
      entry.type === type &&
      `${entry.name} ${entry.details} ${entry.paymentMode} ${entry.type}`.toLowerCase().includes(search.toLowerCase()),
    );
  const filteredResidents = residents.filter((resident) =>
    `${resident.name} ${resident.flatNumber} ${resident.phone} ${resident.email} ${resident.payableAmount}`.toLowerCase().includes(search.toLowerCase()),
  );
  const creditGroups = type === 'credit' || type === 'debit'
    ? monthNames.map((month, index) => ({
      month,
      entries: filteredTransactions.filter((entry) => Number(entry.date.slice(5, 7)) === index + 1),
    })).filter((group) => group.entries.length)
    : [];

  return (
    <div className="app-shell">
      <div className="sticky-top">
      <CreditMarquee slim />

      <header className="site-header">
        <a className="site-brand" href="#home" onClick={(event) => navigateToSection(event, 'home')}>
          <span className="site-brand-mark"><Landmark size={27} strokeWidth={1.7} /></span>
          <span className="site-brand-name"><strong>Ghatakbari</strong><em>Residency</em></span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a className={`site-nav-link ${type === 'home' && (!window.location.hash || window.location.hash === '#home') ? 'active' : ''}`} href="#home" onClick={(event) => navigateToSection(event, 'home')}>Home</a>
          <a className="site-nav-link" href="#about" onClick={(event) => navigateToSection(event, 'about')}>About Us</a>
          <a className="site-nav-link" href="#gallery" onClick={(event) => navigateToSection(event, 'gallery')}>Gallery</a>
          <a className="site-nav-link" href="#location" onClick={(event) => navigateToSection(event, 'location')}>Location</a>
          <a className="site-nav-link" href="#contact" onClick={(event) => navigateToSection(event, 'contact')}>Contact Us</a>
          <a className={`site-nav-link ${type !== 'home' && !isReportScreen ? 'active' : ''}`} href="#transactions" onClick={(event) => {
            event.preventDefault();
            openScreen('transactions');
          }}>Ledger</a>
          <a className={`site-nav-link ${isReportScreen ? 'active' : ''}`} href="#reports" onClick={(event) => {
            event.preventDefault();
            openScreen('reports');
          }}>Reports</a>
        </nav>
        {auth.required && auth.authenticated && <button className="sign-out-button" type="button" onClick={signOut}>Sign out</button>}
      </header>
      </div>

      {type === 'home' ? <LandingPage /> : (
      <main className="main-content">
        <div className="page-content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">REPORTING YEAR {reportingYear}</p>
              <h1>{pageTitle}</h1>
              <p className="page-subtitle">{pageSubtitle}</p>
            </div>
            <div className="date-stamp"><span>REPORTING YEAR</span><label className="year-selector"><select aria-label="Reporting year" value={reportingYear} onChange={(event) => changeReportingYear(event.target.value)}><option value="2026">2026</option><option value="2027">2027</option></select></label></div>
          </section>

          {auth.authenticated ? (
            <>
          {type !== 'residents' && !isReportScreen && <section className="summary-strip" aria-label="Current year totals">
            <div className="summary-item balance-summary"><span>NET BALANCE</span><strong>{money.format(summary.balance)}</strong><small>Cash plus bank balance</small></div>
            <div className="summary-item cash-summary"><span>CASH IN HAND</span><strong>{money.format(summary.cashBalance)}</strong><small>Cash credits less expenses, plus withdrawals</small></div>
            <div className="summary-item bank-summary"><span>BANK ACCOUNT</span><strong>{money.format(summary.bankBalance)}</strong><small>Online credits less expenses and withdrawals</small></div>
            <div className="summary-item"><span>TOTAL CREDIT</span><strong>{money.format(summary.credits)}</strong><small>{money.format(summary.online)} online · {money.format(summary.cash)} cash</small></div>
            <div className="summary-item"><span>TOTAL DEBIT</span><strong>{money.format(summary.debits)}</strong><small>Recorded expenses</small></div>
          </section>}

          {type === 'reports' ? (
            <section className="transactions-hub">
              <div className="transactions-hub-heading">
                <p className="eyebrow">REPORTS</p>
                <h2>Society financial reports</h2>
                <p>Choose a report to view month-wise figures for {reportingYear}.</p>
              </div>
              <div className="landing-actions" aria-label="Reports">
                <button className="landing-action" type="button" onClick={() => openScreen('report-cash-balance')}>
                  <span className="landing-action-icon credit"><Wallet size={18} /></span>
                  <span><strong>Cash balance in hand</strong><small>Month-wise cash balance</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('report-bank-balance')}>
                  <span className="landing-action-icon withdrawal"><Landmark size={18} /></span>
                  <span><strong>Bank balance</strong><small>Month-wise bank account balance</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('report-online-collection')}>
                  <span className="landing-action-icon residents"><Smartphone size={18} /></span>
                  <span><strong>Online collection</strong><small>Month-wise online receipts</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('report-cash-collection')}>
                  <span className="landing-action-icon debit"><IndianRupee size={18} /></span>
                  <span><strong>Cash collection</strong><small>Month-wise cash receipts</small></span>
                </button>
                <button className="landing-action" type="button" onClick={() => openScreen('report-pending')}>
                  <span className="landing-action-icon debit"><Users size={18} /></span>
                  <span><strong>Pending maintenance</strong><small>Residents who have not paid by the 10th</small></span>
                </button>
              </div>
            </section>
          ) : type === 'report-pending' ? (
            <section className="ledger-section">
              <div className="ledger-heading">
                <div><h2>Pending for {monthNames[pendingMonth - 1]} {reportingYear}</h2><span className="entry-count">{pendingRows.length} {pendingRows.length === 1 ? 'resident' : 'residents'}</span></div>
                <div className="form-actions">
                  <label className="year-selector"><select aria-label="Month" value={pendingMonth} onChange={(event) => setPendingMonth(Number(event.target.value))}>{monthNames.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}</select></label>
                  <button className="secondary-button" type="button" onClick={() => openScreen('reports')}><BarChart3 size={15} /> All reports</button>
                </div>
              </div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <div className="table-wrap">
                <table className="entry-table">
                  <thead><tr><th>Flat</th><th>Resident name</th><th>Phone</th><th>Status</th><th className="amount-cell">Payable</th><th className="amount-cell">Paid</th><th className="amount-cell">Pending</th></tr></thead>
                  <tbody>
                    {pendingRows.length ? pendingRows.map(({ resident, due, paid, pending }) => (
                      <tr key={resident.id}>
                        <td className="particular-cell" data-label="Flat">{resident.flatNumber}</td>
                        <td data-label="Resident">{resident.name}</td>
                        <td data-label="Phone">{resident.phone}</td>
                        <td data-label="Status"><span className={`type-tag ${pendingOverdue ? 'debit' : 'credit'}`}>{pendingOverdue ? (paid > 0 ? 'Partly paid · overdue' : 'Overdue') : (paid > 0 ? 'Partly paid' : 'Due by 10th')}</span></td>
                        <td className="amount-cell" data-label="Payable">{money.format(due)}</td>
                        <td className="amount-cell" data-label="Paid">{money.format(paid)}</td>
                        <td className="amount-cell debit" data-label="Pending">{money.format(pending)}</td>
                      </tr>
                    )) : <tr><td className="empty-state" colSpan="7"><div className="empty-icon"><Check size={20} /></div><strong>{residents.length ? 'No pending maintenance' : 'No residents registered yet'}</strong><span>{residents.length ? `Every resident with a payable amount has paid for ${monthNames[pendingMonth - 1]}.` : 'Register residents to track maintenance.'}</span></td></tr>}
                  </tbody>
                  {pendingRows.length > 0 && <tfoot><tr><td colSpan="6" className="particular-cell">Total pending</td><td className="amount-cell debit" data-label="">{money.format(pendingTotal)}</td></tr></tfoot>}
                </table>
              </div>
              <div className="table-footnote"><span>A resident counts as paid when a credit entry in the month names them or their flat, e.g. “Name (3B)”. Residents with a payable amount of 0 are skipped.</span></div>
            </section>
          ) : reportConfig ? (
            <section className="ledger-section">
              <div className="ledger-heading">
                <div><h2>{reportConfig.title} · {reportingYear}</h2><span className="entry-count">12 months</span></div>
                <button className="secondary-button" type="button" onClick={() => openScreen('reports')}><BarChart3 size={15} /> All reports</button>
              </div>
              {error && <p className="error-message" role="alert">{error}</p>}
              <div className="table-wrap">
                <table className="entry-table">
                  <thead><tr><th>Month</th>{reportConfig.columns.map((column) => <th className="amount-cell" key={column.label}>{column.label}</th>)}</tr></thead>
                  <tbody>
                    {report && report.year === reportingYear ? report.months.map((row) => (
                      <tr key={row.month}>
                        <td className="particular-cell month-title">{monthNames[row.month - 1]} {reportingYear}</td>
                        {reportConfig.columns.map((column) => <td className={`amount-cell ${column.tone || ''}`} key={column.label} data-label={column.label}>{column.strong ? <strong>{money.format(column.value(row))}</strong> : money.format(column.value(row))}</td>)}
                      </tr>
                    )) : <tr><td className="empty-state" colSpan={reportConfig.columns.length + 1}><strong>Loading report…</strong></td></tr>}
                  </tbody>
                  {report && report.year === reportingYear && reportConfig.columns.length === 1 && (
                    <tfoot><tr><td className="particular-cell">Total {reportingYear}</td><td className="amount-cell"><strong>{money.format(report.months.reduce((total, row) => total + reportConfig.columns[0].value(row), 0))}</strong></td></tr></tfoot>
                  )}
                </table>
              </div>
            </section>
          ) : type === 'transactions' ? (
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
                <button className="landing-action" type="button" onClick={() => openScreen('residents')}>
                  <span className="landing-action-icon residents"><Users size={18} /></span>
                  <span><strong>Residents</strong><small>Register and manage society residents</small></span>
                </button>
              </div>
            </section>
          ) : type === 'residents' ? (
            <>
              <section className="entry-panel" id="resident-entry-form">
                <div className="panel-heading">
                  <div><h2>{editingResidentId ? 'Edit resident' : 'Register a resident'}</h2><p>{editingResidentId ? 'Update the selected resident’s details.' : 'Add a resident to the society directory.'}</p></div>
                  <div className="screen-type-badge residents">{editingResidentId ? <Pencil size={16} /> : <UserPlus size={16} />}{editingResidentId ? 'Editing' : 'Resident'}</div>
                </div>
                <form onSubmit={saveResident}>
                  <div className="resident-form-grid">
                    <label className="field"><span>Resident name</span><input value={residentForm.name} onChange={(event) => setResidentForm({ ...residentForm, name: event.target.value })} placeholder="Full name" required /></label>
                    <label className="field"><span>Flat number</span><input value={residentForm.flatNumber} onChange={(event) => setResidentForm({ ...residentForm, flatNumber: event.target.value })} placeholder="e.g. 3B" required /></label>
                    <label className="field"><span>Phone number</span><input type="tel" value={residentForm.phone} onChange={(event) => setResidentForm({ ...residentForm, phone: event.target.value })} placeholder="10-digit phone number" required /></label>
                    <label className="field"><span>Email <em>Optional</em></span><input type="email" value={residentForm.email} onChange={(event) => setResidentForm({ ...residentForm, email: event.target.value })} placeholder="resident@example.com" /></label>
                    <label className="field"><span>Payable amount</span><div className="amount-input"><IndianRupee size={16} /><input type="number" min="0" step="0.01" inputMode="decimal" value={residentForm.payableAmount} onChange={(event) => setResidentForm({ ...residentForm, payableAmount: event.target.value })} placeholder="0.00" required /></div></label>
                  </div>
                  <div className="form-footer">
                    <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : <span>Flat number and phone number must be unique.</span>}</p>
                    <div className="form-actions">
                      {editingResidentId && <button className="secondary-button" type="button" onClick={cancelResidentEdit}>Cancel</button>}
                      <button className="save-button" type="submit" disabled={saving}>{editingResidentId ? <Pencil size={16} /> : <UserPlus size={16} />}{saving ? 'Saving…' : editingResidentId ? 'Save changes' : 'Register resident'}</button>
                    </div>
                  </div>
                </form>
              </section>

              <section className="ledger-section">
                <div className="ledger-heading">
                  <div><h2>Registered residents</h2><span className="entry-count">{filteredResidents.length} {filteredResidents.length === 1 ? 'resident' : 'residents'}</span></div>
                  <label className="search-box"><Search size={16} /><input aria-label="Search residents" placeholder="Search residents" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                </div>
                <div className="table-wrap">
                  <table className="entry-table">
                    <thead><tr><th>Flat</th><th>Resident name</th><th>Phone</th><th>Email</th><th className="amount-cell">Payable amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {filteredResidents.length ? filteredResidents.map((resident) => (
                        <tr key={resident.id}>
                          <td className="particular-cell" data-label="Flat">{resident.flatNumber}</td>
                          <td data-label="Resident">{resident.name}</td>
                          <td data-label="Phone">{resident.phone}</td>
                          <td data-label="Email">{resident.email || '—'}</td>
                          <td className="amount-cell" data-label="Payable">{money.format(payableAmount(resident.payableAmount))}</td>
                          <td className="action-cell">
                            <div className="row-actions">
                              <button className="edit-button" type="button" title="Edit resident" onClick={() => editResident(resident)}><Pencil size={15} /></button>
                              <button className="delete-button" type="button" title="Delete resident" onClick={() => removeResident(resident.id)}><Trash2 size={15} /></button>
                            </div>
                          </td>
                        </tr>
                      )) : <tr><td className="empty-state" colSpan="6"><div className="empty-icon"><Users size={20} /></div><strong>{search ? 'No matching residents' : 'No residents registered yet'}</strong><span>{search ? 'Try another search.' : 'Registered residents will appear here.'}</span></td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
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
                  <label className="field"><span>Date</span><input type="date" min={`${reportingYear}-01-01`} max={`${reportingYear}-12-31`} value={withdrawalForm.date} onChange={(event) => setWithdrawalForm({ ...withdrawalForm, date: event.target.value })} required /></label>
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
                  <label className="field"><span>Date</span><input type="date" min={`${reportingYear}-01-01`} max={`${reportingYear}-12-31`} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
                  <label className="field"><span>{type === 'credit' ? 'Member / income source' : 'Particulars'}</span>
                    {type === 'credit'
                      ? <input list="resident-members" value={form.name} onChange={(event) => selectResidentMember(event.target.value)} placeholder="Search resident or income source" required />
                      : <input list="debit-categories" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. LIFT AMC" required />}
                    <datalist id="resident-members">{residents.map((resident) => <option key={resident.id} value={`${resident.name} (${resident.flatNumber})`} />)}</datalist>
                    <datalist id="debit-categories">{debitCategories.map((category) => <option key={category} value={category} />)}</datalist>
                  </label>
                  <label className="field amount-field"><span>Amount</span><div className="amount-input"><IndianRupee size={16} /><input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} required /></div></label>
                  <fieldset className="field mode-field"><legend>{type === 'credit' ? 'Received by' : 'Paid by'}</legend><div className="mode-options">{['Online', 'Cash'].map((mode) => <button type="button" key={mode} className={form.paymentMode === mode ? 'mode-option chosen' : 'mode-option'} onClick={() => setForm({ ...form, paymentMode: mode })}>{mode}</button>)}</div></fieldset>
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
            {type === 'credit' || type === 'debit' ? (
              <div className="month-panels">
                {creditGroups.length ? creditGroups.map(({ month, entries }) => {
                  const monthTotal = entries.reduce((total, entry) => total + Number(entry.amount), 0);
                  return (
                    <details className="month-panel" key={month} open={month === monthNames[new Date().getMonth()]}>
                      <summary>
                        <span><strong>{month} {reportingYear}</strong><small>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</small></span>
                        <span className={`month-panel-total ${type}`}>{money.format(monthTotal)}<ChevronDown size={17} /></span>
                      </summary>
                      <div className="table-wrap">
                        <table className="entry-table">
                          <thead><tr><th>Date</th><th>Particulars</th><th>Method</th><th>Details</th><th className="amount-cell">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
                          <tbody>{entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="date-cell" data-label="Date">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                              <td className="particular-cell" data-label="Particulars">{entry.name}</td>
                              <td data-label="Method">{entry.paymentMode}</td>
                              <td className="details-cell" data-label="Details">{entry.details || '—'}</td>
                              <td className={`amount-cell ${type}`} data-label="Amount">{type === 'credit' ? '+' : '−'}{money.format(entry.amount)}</td>
                              <td className="action-cell"><button className="delete-button" type="button" title="Delete entry" onClick={() => removeEntry(entry.id)}><Trash2 size={15} /></button></td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </details>
                  );
                }) : <div className="empty-state month-empty"><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : `No ${type} entries recorded yet`}</strong><span>{search ? 'Try another search.' : `Saved ${type === 'credit' ? 'credits' : 'debits'} will appear here.`}</span></div>}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="entry-table">
                  <thead><tr><th>Date</th>{type === 'withdrawal' ? <><th>Withdrawal by</th><th className="amount-cell">Amount withdrawn</th></> : <><th>Particulars</th><th>Type</th><th>Method</th><th>Details</th><th className="amount-cell">Amount</th></>}<th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {filteredTransactions.length ? filteredTransactions.map((entry) => type === 'withdrawal' ? (
                      <tr key={entry.id}>
                        <td className="date-cell" data-label="Date">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                        <td className="particular-cell" data-label="Withdrawal by">{entry.withdrawnBy || '—'}</td>
                        <td className="amount-cell debit" data-label="Amount">{money.format(entry.amount)}</td>
                        <td className="action-cell"><button className="delete-button" type="button" title="Delete withdrawal" onClick={() => removeWithdrawal(entry.id)}><Trash2 size={15} /></button></td>
                      </tr>
                    ) : (
                      <tr key={entry.id}>
                        <td className="date-cell" data-label="Date">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                        <td className="particular-cell" data-label="Particulars">{entry.name}</td>
                        <td data-label="Type"><span className={`type-tag ${entry.type}`}>{entry.type === 'credit' ? 'Credit' : 'Debit'}</span></td>
                        <td data-label="Method">{entry.paymentMode}</td><td className="details-cell" data-label="Details">{entry.details || '—'}</td>
                        <td className={`amount-cell ${entry.type}`} data-label="Amount">{entry.type === 'credit' ? '+' : '−'}{money.format(entry.amount)}</td>
                        <td className="action-cell"><button className="delete-button" type="button" title="Delete entry" onClick={() => removeEntry(entry.id)}><Trash2 size={15} /></button></td>
                      </tr>
                    )) : <tr><td className="empty-state" colSpan={type === 'withdrawal' ? 4 : 7}><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : type === 'withdrawal' ? 'No withdrawals recorded yet' : 'No entries recorded yet'}</strong><span>{search ? 'Try another search.' : type === 'withdrawal' ? 'Recorded ATM withdrawals will appear here.' : 'Your saved credits and debits will appear here.'}</span></td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <div className="table-footnote"><span><span className="live-dot" />Live ledger</span><span>{type === 'credit' || type === 'debit' ? `${creditGroups.length} months` : `Showing ${filteredTransactions.length} entries`}</span></div>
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

      <CreditMarquee />
    </div>
  );
}

export default App;