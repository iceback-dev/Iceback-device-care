import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Sparkles } from 'lucide-react';
import { useAuth, usePageTitle } from '../lib/auth';
import { Field } from '../components/ui';

export default function Activate() {
  usePageTitle('Enter your license key');
  const { activate, startTrial, user } = useAuth();
  const navigate = useNavigate();
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [trialKey, setTrialKey] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await activate(key.trim(), name.trim());
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const trial = async () => {
    setError('');
    setBusy(true);
    try {
      const data = await startTrial(name.trim() || 'New customer');
      setTrialKey(data.trialKey);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page">
      <div className="center-narrow">
        <div className="card">
          <span className="badge">No email · No password</span>
          <h1 className="page-title" style={{ marginTop: 14 }}>
            Enter your license key
          </h1>
          <p className="page-sub">
            Your license key is your account. One key covers the diagnostics, repair bundles, IMEI checks and repair
            requests on your plan.
          </p>

          {user ? (
            <div className="alert alert-ok" style={{ marginTop: 18 }}>
              You are already signed in as <strong>{user.name}</strong>.{' '}
              <Link to="/dashboard" style={{ textDecoration: 'underline' }}>
                Go to dashboard
              </Link>
            </div>
          ) : null}

          <form onSubmit={submit} className="stack" style={{ marginTop: 20 }}>
            <Field label="License key" hint="Format: ICB-XXXX-XXXX-XXXX-XXXX">
              <input
                className="input mono"
                value={key}
                onChange={(event) => setKey(event.target.value.toUpperCase())}
                placeholder="ICB-XXXX-XXXX-XXXX-XXXX"
                autoComplete="off"
                spellCheck={false}
                required
              />
            </Field>
            <Field label="Your name" hint="Optional — shown on reports and repair requests.">
              <input
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Tinashe Moyo"
              />
            </Field>

            {error ? <div className="alert alert-error">{error}</div> : null}

            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <KeyRound size={16} />}
              {busy ? 'Checking key...' : 'Activate license'}
            </button>
          </form>

          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--line-soft)' }}>
            <p className="label">No key yet?</p>
            <p className="muted small" style={{ marginBottom: 12 }}>
              Start a free 3-day trial with 1 device. Your trial key is shown after activation so you can sign back in.
            </p>
            <button type="button" className="btn btn-ghost btn-block" onClick={trial} disabled={busy}>
              <Sparkles size={15} /> Start free trial
            </button>
            {trialKey ? <div className="key-display" style={{ marginTop: 12 }}>{trialKey}</div> : null}
          </div>

          <p className="hint" style={{ marginTop: 18 }}>
            Paid plans are requested from the License page after you sign in. EcoCash and OneMoney references are
            verified by the workshop before a key is issued.
          </p>
        </div>
      </div>
    </div>
  );
}
