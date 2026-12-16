import { useState } from 'react';
import { Check, UserPlus } from 'lucide-react';

export default function RegistrationForm({ request, onBack, onRegistered }) {
  const [details, setDetails] = useState({ name: '', surname: '', mobile: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function registerUser(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await request('/api/users/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details),
      });
      setDetails({ name: '', surname: '', mobile: '' });
      setNotice(`Registration submitted. Your user ID is ${result.userId}.`);
      onRegistered(result.userId);
    } catch (registrationError) {
      setError(registrationError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={registerUser}>
      <div className="registration-grid">
        <label className="field"><span>Name</span><input value={details.name} onChange={(event) => setDetails({ ...details, name: event.target.value })} autoComplete="given-name" required /></label>
        <label className="field"><span>Surname</span><input value={details.surname} onChange={(event) => setDetails({ ...details, surname: event.target.value })} autoComplete="family-name" required /></label>
        <label className="field"><span>Mobile number</span><input type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength="10" value={details.mobile} onChange={(event) => setDetails({ ...details, mobile: event.target.value })} autoComplete="tel" placeholder="10-digit mobile number" required /></label>
      </div>
      <div className="form-footer">
        <p className="form-feedback" role="status">{error ? <span className="error-message">{error}</span> : notice ? <span className="success-message"><Check size={14} />{notice}</span> : <span>Approval is required before you can sign in.</span>}</p>
        <div className="form-actions">
          <button className="secondary-button" type="button" onClick={onBack}>Back to sign in</button>
          <button className="save-button" type="submit" disabled={saving}><UserPlus size={16} />{saving ? 'Submitting…' : 'Register'}</button>
        </div>
      </div>
    </form>
  );
}
