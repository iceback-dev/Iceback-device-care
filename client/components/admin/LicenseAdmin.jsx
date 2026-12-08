import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, Field, StatusBadge } from '../ui';

export default function LicenseAdmin({ onChanged }) {
  const [licenses, setLicenses] = useState([]);
  const [form, setForm] = useState({ plan: 'pro_monthly', days: '', activations: '', note: '' });
  const [createdKey, setCreatedKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api('/admin/licenses')
      .then((data) => setLicenses(data.licenses))
      .catch(() => setLicenses([]));

  useEffect(() => {
    load();
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setCreatedKey('');
    try {
      const data = await api('/admin/licenses', {
        method: 'POST',
        body: {
          plan: form.plan,
          days: form.days ? Number(form.days) : undefined,
          activations: form.activations ? Number(form.activations) : undefined,
          note: form.note,
          storeKey: true,
        },
      });
      setCreatedKey(data.key);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (license, status) => {
    setError('');
    try {
      await api(`/admin/licenses/${license.id}/status`, { method: 'POST', body: { status } });
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Card title="License keys" icon={KeyRound}>
      <form className="grid grid-4" onSubmit={create}>
        <Field label="Plan">
          <select className="select" value={form.plan} onChange={(event) => setForm({ ...form, plan: event.target.value })}>
            <option value="trial">Trial</option>
            <option value="pro_monthly">Pro Monthly</option>
            <option value="pro_yearly">Pro Yearly</option>
            <option value="one_time">Workshop One-Time</option>
            <option value="admin">Administrator</option>
          </select>
        </Field>
        <Field label="Days">
          <input className="input" value={form.days} onChange={(event) => setForm({ ...form, days: event.target.value })} placeholder="30" />
        </Field>
        <Field label="Devices">
          <input className="input" value={form.activations} onChange={(event) => setForm({ ...form, activations: event.target.value })} placeholder="3" />
        </Field>
        <Field label="Note">
          <input className="input" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="EcoCash MP12345" />
        </Field>
        <div className="row" style={{ gridColumn: '1 / -1' }}>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? <span className="spinner" /> : <KeyRound size={15} />}
            {busy ? 'Generating...' : 'Generate key'}
          </button>
          {createdKey ? <span className="key-display" style={{ padding: '8px 12px', fontSize: 13 }}>{createdKey}</span> : null}
        </div>
      </form>

      {error ? <div className="alert alert-error" style={{ marginTop: 12 }}>{error}</div> : null}

      <div className="table-wrap" style={{ marginTop: 16 }}>
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Plan</th>
              <th>Devices</th>
              <th>Expires</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {licenses.slice(0, 20).map((license) => (
              <tr key={license.id}>
                <td className="mono small">{license.key || `•••• ${license.masked?.slice(-4) || ''}`}</td>
                <td>{license.plan_name}</td>
                <td className="muted">
                  {license.activations_used}/{license.activations_limit}
                </td>
                <td className="muted small">{new Date(license.expires_at).toLocaleDateString('en-GB')}</td>
                <td>
                  <StatusBadge status={license.status} />
                </td>
                <td>
                  <div className="row">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(license, 'suspended')}>
                      Suspend
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(license, 'revoked')}>
                      Revoke
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {licenses.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">No keys issued yet.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <Badge tone="warn">Keys are shown once at creation</Badge>
        <span className="hint">Bulk keys are stored hashed; only customer-issued keys stay readable.</span>
      </div>
    </Card>
  );
}
