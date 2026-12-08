import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Field, Loading, StatusBadge } from '../components/ui';

const METHODS = [
  { value: 'ecocash', label: 'EcoCash' },
  { value: 'onemoney', label: 'OneMoney' },
  { value: 'stripe', label: 'Card (Stripe)' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash at the workshop' },
];

function PlanCard({ data, onDeactivate }) {
  const license = data.license;
  if (!license) {
    return (
      <Card title="Current plan" icon={KeyRound}>
        <p className="muted small">No license on this session.</p>
      </Card>
    );
  }
  return (
    <Card title="Current plan" icon={KeyRound}>
      <div className="key-display">{license.key || 'Workshop-issued key'}</div>
      <div className="row" style={{ marginTop: 12 }}>
        <Badge>{license.plan_name}</Badge>
        <Badge tone="green">{license.days_left} days left</Badge>
        <Badge tone="warn">
          {license.activations_used}/{license.activations_limit} devices
        </Badge>
      </div>
      <p className="hint" style={{ marginTop: 10 }}>
        Expires {new Date(license.expires_at).toLocaleDateString('en-GB')}
      </p>
      <div className="stack" style={{ marginTop: 14 }}>
        <p className="label">Activations</p>
        {data.activations.length === 0 ? (
          <p className="muted small">No activations recorded.</p>
        ) : (
          data.activations.map((activation) => (
            <div className="between" key={activation.id}>
              <span className="small">{activation.label}</span>
              <span className="row">
                <span className="hint">{new Date(activation.created_at).toLocaleDateString('en-GB')}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDeactivate(activation)}>
                  Free slot
                </button>
              </span>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

function PaymentsCard({ payments }) {
  return (
    <Card title="Payment history">
      {payments.length === 0 ? (
        <p className="muted small">No payments yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{payment.plan}</td>
                  <td>${(payment.amount_cents / 100).toFixed(2)}</td>
                  <td className="muted">{payment.method}</td>
                  <td>
                    <StatusBadge status={payment.status} />
                  </td>
                  <td className="muted">{new Date(payment.created_at).toLocaleDateString('en-GB')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function LicensePage() {
  usePageTitle('License manager');
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [plan, setPlan] = useState('pro_monthly');
  const [method, setMethod] = useState('ecocash');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [licenseData, paymentData] = await Promise.all([api('/license'), api('/payments')]);
      setData(licenseData);
      setPayments(paymentData.payments);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const request = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/payments/request', { method: 'POST', body: { plan, method, reference } });
      setNotice('Payment submitted. The workshop verifies it, then issues your key.');
      setReference('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async (activation) => {
    setError('');
    try {
      await api('/license/deactivate', { method: 'POST', body: { activation_id: activation.id } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const [licenseData, paymentData] = await Promise.all([api('/license'), api('/payments')]);
      setData(licenseData);
      setPayments(paymentData.payments);
    } catch (err) {
      setError(err.message);
    }
  }

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/payments/request', { method: 'POST', body: { plan, method, reference } });
      setReference('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="container page">
        <Loading label="Loading license" />
      </div>
    );
  }

  const selectedPlan = data.plans.find((item) => item.code === plan);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">License manager</p>
          <h1 className="page-title">Your key, your devices</h1>
          <p className="page-sub">No email and no password — the key is the account. Keep it somewhere safe.</p>
        </div>
        {data.license ? <StatusBadge status={data.license.status} /> : null}
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="split">
        <div className="stack">
          <PlanCard data={data} onDeactivate={deactivate} />
          <PaymentsCard payments={payments} />
        </div>

        <Card title="Renew or upgrade">
          <form className="stack" onSubmit={submit}>
            <Field label="Plan">
              <select className="select" value={plan} onChange={(event) => setPlan(event.target.value)}>
                {data.plans.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name} — ${(item.price_cents / 100).toFixed(2)} · {item.days} days
                  </option>
                ))}
              </select>
            </Field>
            <p className="hint">{selectedPlan?.blurb}</p>
            <Field label="Payment method">
              <select className="select" value={method} onChange={(event) => setMethod(event.target.value)}>
                {METHODS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Payment reference" hint="EcoCash/OneMoney transaction ID or bank reference.">
              <input className="input" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="MP1234567" />
            </Field>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <KeyRound size={15} />}
              {busy ? 'Submitting...' : `Request ${selectedPlan?.name || 'plan'}`}
            </button>
          </form>
          <div className="alert alert-warn" style={{ marginTop: 14 }}>
            A key is only issued after the workshop verifies the payment. Nothing is activated on an unverified
            reference.
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <Badge>EcoCash</Badge>
            <Badge>OneMoney</Badge>
            <Badge>Stripe</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
