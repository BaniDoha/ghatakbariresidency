import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, ChevronDown, IndianRupee, Landmark, Pencil, Plus, Search, Trash2, UserCheck, UserPlus, Users } from 'lucide-react';
import LandingPage from './LandingPage.jsx';
import RegistrationForm from './RegistrationForm.jsx';

const debitCategories = ['[MISC]', '[SWEEPER]', 'LIFT AMC'];
const today = new Date().toISOString().slice(0, 10);
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const emptySummary = { credits: 0, debits: 0, cash: 0, online: 0, cashBalance: 0, bankBalance: 0, count: 0, balance: 0 };
const payableAmount = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const screenFromHash = () => {
  const screen = window.location.hash.slice(1);
  return ['home', 'transactions', 'credit', 'debit', 'withdrawal', 'residents', 'report', 'approvals', 'account', 'register'].includes(screen) ? screen : 'home';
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
  const [reportingYear, setReportingYear] = useState(2026);
  const [form, setForm] = useState({ date: today, name: '', amount: '', paymentMode: 'Online', details: '' });
  const [withdrawalForm, setWithdrawalForm] = useState({ date: today, amount: '', withdrawnBy: '' });
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [residents, setResidents] = useState([]);
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState(emptySummary);
  const [residentForm, setResidentForm] = useState({ name: '', flatNumber: '', phone: '', email: '', payableAmount: '' });
  const [editingResidentId, setEditingResidentId] = useState(null);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [auth, setAuth] = useState({ checking: true, required: false, configured: false, authenticated: false });
  const [loginPassword, setLoginPassword] = useState('');
  const [loginMode, setLoginMode] = useState('resident');
  const [authView, setAuthView] = useState('login');
  const [loginDetails, setLoginDetails] = useState({ userId: '' });
  const [approvalRoles, setApprovalRoles] = useState({});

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

  async function refreshResidents() {
    setResidents(await request('/api/residents'));
  }

  async function refreshUsers() {
    setUsers(await request('/api/users'));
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
      refreshResidents().catch((loadError) => setError(loadError.message));
    }
    if (auth.authenticated && auth.role === 'admin' && type === 'approvals') {
      refreshUsers().catch((loadError) => setError(loadError.message));
    }
    if (auth.authenticated && auth.role === 'resident' && type === 'approvals') {
      setType('report');
      window.location.hash = 'report';
    }
    if (auth.authenticated && type === 'account') {
      const nextType = auth.role === 'resident' ? 'report' : 'transactions';
      setType(nextType);
      window.location.hash = nextType;
    }
    if (auth.authenticated && type !== 'home' && type !== 'residents' && type !== 'approvals') {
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
      const body = loginMode === 'admin'
        ? { loginType: 'admin', password: loginPassword }
        : { loginType: 'resident', userId: loginDetails.userId };
      const session = await request('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      setAuth((current) => ({ ...current, ...session, checking: false }));
      setLoginPassword('');
      const nextType = session.role === 'resident' ? 'report' : 'transactions';
      setType(nextType);
      window.location.hash = nextType;
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSaving(false);
    }

  }

  async function approveUser(userId) {
    const role = approvalRoles[userId] || 'resident';
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request(`/api/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      setNotice(`User ${userId} approved as ${role}.`);
      await refreshUsers();
    } catch (approvalError) {
      setError(approvalError.message);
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
      setUsers([]);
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
  const creditGroups = type === 'credit'
    ? monthNames.map((month, index) => ({
      month,
      entries: filteredTransactions.filter((entry) => Number(entry.date.slice(5, 7)) === index + 1),
    })).filter((group) => group.entries.length)
    : [];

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
          <a className="site-nav-link" href="#gallery" onClick={(event) => navigateToSection(event, 'gallery')}>Gallery</a>
          <a className="site-nav-link" href="#location" onClick={(event) => navigateToSection(event, 'location')}>Location</a>
          <a className="site-nav-link" href="#contact" onClick={(event) => navigateToSection(event, 'contact')}>Contact Us</a>
          {auth.role === 'admin' && <>
            <a className={`site-nav-link ${['transactions', 'credit', 'debit', 'withdrawal', 'residents'].includes(type) ? 'active' : ''}`} href="#transactions" onClick={(event) => {
              event.preventDefault();
              openScreen('transactions');
            }}>Ledger</a>
            <a className={`site-nav-link ${type === 'approvals' ? 'active' : ''}`} href="#approvals" onClick={(event) => {
              event.preventDefault();
              openScreen('approvals');
            }}>Approvals</a>
          </>}
          {auth.role === 'resident' && <a className={`site-nav-link ${type === 'report' ? 'active' : ''}`} href="#report" onClick={(event) => {
            event.preventDefault();
            openScreen('report');
          }}>Report</a>}
          {!auth.authenticated && <a className={`site-nav-link ${['account', 'register'].includes(type) ? 'active' : ''}`} href="#register" onClick={(event) => {
            event.preventDefault();
            setAuthView('register');
            openScreen('register');
          }}>Register / Sign In</a>}
        </nav>
        {auth.authenticated && <button className="sign-out-button" type="button" onClick={signOut}>Sign out</button>}
      </header>

      {type === 'home' ? <LandingPage /> : (
      <main className="main-content">
        <div className="page-content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">REPORTING YEAR {reportingYear}</p>
              <h1>{type === 'transactions' ? 'Transactions' : type === 'credit' ? 'Credit entries' : type === 'debit' ? 'Debit entries' : type === 'withdrawal' ? 'ATM withdrawal' : type === 'residents' ? 'Residents' : type === 'report' ? 'Society report' : type === 'account' || type === 'register' ? 'Resident account' : 'User approvals'}</h1>
              <p className="page-subtitle">{type === 'transactions' ? 'Manage society credits, expenses, and withdrawals.' : type === 'credit' ? 'Record society income and member receipts.' : type === 'debit' ? 'Record society expenses and payments.' : type === 'withdrawal' ? 'Move funds from the bank account to cash in hand.' : type === 'residents' ? 'Register residents and maintain the society directory.' : type === 'report' ? 'View the society ledger for the selected reporting year.' : type === 'account' || type === 'register' ? 'Register for access or sign in with an approved account.' : 'Review registrations and assign user access.'}</p>
            </div>
            <div className="date-stamp"><span>REPORTING YEAR</span><label className="year-selector"><select aria-label="Reporting year" value={reportingYear} onChange={(event) => changeReportingYear(event.target.value)}><option value="2026">2026</option><option value="2027">2027</option></select></label></div>
          </section>

          {auth.authenticated ? (
            <>
          {type !== 'residents' && type !== 'approvals' && <section className="summary-strip" aria-label="Current year totals">
            <div className="summary-item balance-summary"><span>NET BALANCE</span><strong>{money.format(summary.balance)}</strong><small>Cash plus bank balance</small></div>
            <div className="summary-item cash-summary"><span>CASH IN HAND</span><strong>{money.format(summary.cashBalance)}</strong><small>Cash credits less expenses, plus withdrawals</small></div>
            <div className="summary-item bank-summary"><span>BANK ACCOUNT</span><strong>{money.format(summary.bankBalance)}</strong><small>Online credits less expenses and withdrawals</small></div>
            <div className="summary-item"><span>TOTAL CREDIT</span><strong>{money.format(summary.credits)}</strong><small>{money.format(summary.online)} online · {money.format(summary.cash)} cash</small></div>
            <div className="summary-item"><span>TOTAL DEBIT</span><strong>{money.format(summary.debits)}</strong><small>Recorded expenses</small></div>
          </section>}

          {type === 'report' ? (
            <section className="ledger-section">
              <div className="ledger-heading">
                <div><h2>Ledger report</h2><span className="entry-count">{filteredTransactions.length} entries</span></div>
                <label className="search-box"><Search size={16} /><input aria-label="Search report" placeholder="Search report" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Particulars</th><th>Type</th><th>Method</th><th>Details</th><th className="amount-cell">Amount</th></tr></thead>
                  <tbody>
                    {filteredTransactions.length ? filteredTransactions.map((entry) => (
                      <tr key={entry.id}>
                        <td className="date-cell">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                        <td className="particular-cell">{entry.name}</td>
                        <td><span className={`type-tag ${entry.type}`}>{entry.type === 'credit' ? 'Credit' : 'Debit'}</span></td>
                        <td>{entry.paymentMode}</td>
                        <td className="details-cell">{entry.details || '—'}</td>
                        <td className={`amount-cell ${entry.type}`}>{entry.type === 'credit' ? '+' : '−'}{money.format(entry.amount)}</td>
                      </tr>
                    )) : <tr><td className="empty-state" colSpan="6"><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : 'No ledger entries for this year'}</strong><span>{search ? 'Try another search.' : 'Transactions for the selected year will appear here.'}</span></td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          ) : type === 'approvals' ? (
            <section className="ledger-section">
              <div className="ledger-heading">
                <div><h2>User registrations</h2><span className="entry-count">{users.length} users</span></div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>User ID</th><th>Name</th><th>Mobile</th><th>Status</th><th>Role / Access</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {users.length ? users.map((user) => (
                      <tr key={user.id}>
                        <td className="particular-cell">{user.userId}</td>
                        <td>{user.name} {user.surname}</td>
                        <td>{user.mobile}</td>
                        <td><span className={`status-tag ${user.status}`}>{user.status}</span></td>
                        <td>
                          {user.status === 'pending' ? (
                            <select className="role-select" value={approvalRoles[user.userId] || 'resident'} onChange={(event) => setApprovalRoles((current) => ({ ...current, [user.userId]: event.target.value }))}>
                              <option value="resident">Resident / Report</option>
                              <option value="admin">Admin / Ledger</option>
                            </select>
                          ) : `${user.role} / ${user.accessTab}`}
                        </td>
                        <td>
                          {user.status === 'pending' && <button className="approve-button" type="button" disabled={saving} onClick={() => approveUser(user.userId)}><UserCheck size={15} />Approve</button>}
                        </td>
                      </tr>
                    )) : <tr><td className="empty-state" colSpan="6"><div className="empty-icon"><Users size={20} /></div><strong>No registrations yet</strong><span>New resident registrations will appear here.</span></td></tr>}
                  </tbody>
                </table>
              </div>
              <p className="approval-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : null}</p>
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
                  <table>
                    <thead><tr><th>Flat</th><th>Resident name</th><th>Phone</th><th>Email</th><th className="amount-cell">Payable amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {filteredResidents.length ? filteredResidents.map((resident) => (
                        <tr key={resident.id}>
                          <td className="particular-cell">{resident.flatNumber}</td>
                          <td>{resident.name}</td>
                          <td>{resident.phone}</td>
                          <td>{resident.email || '—'}</td>
                          <td className="amount-cell">{money.format(payableAmount(resident.payableAmount))}</td>
                          <td>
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
            {type === 'credit' ? (
              <div className="month-panels">
                {creditGroups.length ? creditGroups.map(({ month, entries }) => {
                  const monthTotal = entries.reduce((total, entry) => total + Number(entry.amount), 0);
                  return (
                    <details className="month-panel" key={month} open={month === monthNames[new Date().getMonth()]}>
                      <summary>
                        <span><strong>{month} {reportingYear}</strong><small>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</small></span>
                        <span className="month-panel-total">{money.format(monthTotal)}<ChevronDown size={17} /></span>
                      </summary>
                      <div className="table-wrap">
                        <table>
                          <thead><tr><th>Date</th><th>Particulars</th><th>Method</th><th>Details</th><th className="amount-cell">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
                          <tbody>{entries.map((entry) => (
                            <tr key={entry.id}>
                              <td className="date-cell">{new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${entry.date}T00:00:00`))}</td>
                              <td className="particular-cell">{entry.name}</td>
                              <td>{entry.paymentMode}</td>
                              <td className="details-cell">{entry.details || '—'}</td>
                              <td className="amount-cell credit">+{money.format(entry.amount)}</td>
                              <td><button className="delete-button" type="button" title="Delete entry" onClick={() => removeEntry(entry.id)}><Trash2 size={15} /></button></td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </details>
                  );
                }) : <div className="empty-state month-empty"><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : 'No credit entries recorded yet'}</strong><span>{search ? 'Try another search.' : 'Saved credits will appear here.'}</span></div>}
              </div>
            ) : (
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
                        <td className={`amount-cell ${entry.type}`}>−{money.format(entry.amount)}</td>
                        <td><button className="delete-button" type="button" title="Delete entry" onClick={() => removeEntry(entry.id)}><Trash2 size={15} /></button></td>
                      </tr>
                    )) : <tr><td className="empty-state" colSpan={type === 'withdrawal' ? 4 : 7}><div className="empty-icon"><Landmark size={20} /></div><strong>{search ? 'No matching entries' : type === 'withdrawal' ? 'No withdrawals recorded yet' : 'No entries recorded yet'}</strong><span>{search ? 'Try another search.' : type === 'withdrawal' ? 'Recorded ATM withdrawals will appear here.' : 'Your saved credits and debits will appear here.'}</span></td></tr>}
                  </tbody>
                </table>
              </div>
            )}
            <div className="table-footnote"><span><span className="live-dot" />Live ledger</span><span>{type === 'credit' ? `${creditGroups.length} months` : `Showing ${filteredTransactions.length} entries`}</span></div>
          </section>
            </>
          )}
          <footer className="page-footer"><span><Landmark size={14} /> Ghatakbari Residency</span><span>Amounts in Indian rupees (INR)</span></footer>
            </>
          ) : (
            <section className="entry-panel admin-login">
              <div className="panel-heading">
                <div><h2>{authView === 'login' ? 'Sign in' : 'Register as a resident'}</h2><p>{authView === 'login' ? 'Use your approved account or administrator credentials.' : 'Submit your details for administrator approval.'}</p></div>
              </div>
              {auth.checking ? <p role="status">Checking account access…</p> : authView === 'register' ? (
                <RegistrationForm
                  request={request}
                  onBack={() => { setAuthView('login'); setError(''); setNotice(''); }}
                  onRegistered={(userId) => {
                    setNotice(`Registration submitted. Your user ID is ${userId}.`);
                    setAuthView('login');
                  }}
                />
              ) : !auth.configured ? (
                <p className="error-message" role="alert">Sign-in is not configured on the server. Set the required administrator environment variables.</p>
              ) : (
                <>
                  <div className="login-mode-tabs" role="tablist" aria-label="Login type">
                    <button type="button" className={loginMode === 'resident' ? 'chosen' : ''} onClick={() => setLoginMode('resident')}>Resident</button>
                    <button type="button" className={loginMode === 'admin' ? 'chosen' : ''} onClick={() => setLoginMode('admin')}>Administrator</button>
                  </div>
                  <form onSubmit={signIn}>
                    {loginMode === 'admin' ? (
                      <label className="field"><span>Admin password</span><input type="password" autoComplete="current-password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} required /></label>
                    ) : (
                      <label className="field"><span>User ID</span><input value={loginDetails.userId} onChange={(event) => setLoginDetails({ userId: event.target.value })} placeholder="USR-..." autoCapitalize="characters" required /></label>
                    )}
                    <div className="form-footer">
                      <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : <span>Access is protected by a secure server session.</span>}</p>
                      <div className="form-actions">
                        {loginMode === 'resident' && <button className="secondary-button" type="button" onClick={() => { setAuthView('register'); setError(''); setNotice(''); }}>Register</button>}
                        <button className="save-button" type="submit" disabled={saving}>{saving ? 'Signing in…' : 'Sign in'}</button>
                      </div>
                    </div>
                  </form>
                </>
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