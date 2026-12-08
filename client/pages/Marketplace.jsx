import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading, StatusBadge } from '../components/ui';

export default function Marketplace() {
  usePageTitle('Repair marketplace');
  const [repairs, setRepairs] = useState(null);
  const [technician, setTechnician] = useState(null);
  const [form, setForm] = useState({ device_label: '', problem: '' });
  const [application, setApplication] = useState({ name: '', city: '', phone: '', skills: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [repairData, techData] = await Promise.all([api('/repairs'), api('/technicians/me')]);
      setRepairs(repairData.repairs);
      setTechnician(techData.technician);
    } catch {
      setRepairs([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/repairs', { method: 'POST', body: form });
      setForm({ device_label: '', problem: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const apply = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/technicians/apply', { method: 'POST', body: application });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const quote = async (repair) => {
    const amount = window.prompt('Quote in cents, for example 2500 for $25.00', '2500');
    if (!amount) return;
    setError('');
    try {
      await api(`/repairs/${repair.id}/quote`, { method: 'POST', body: { amount_cents: Number(amount) } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const setStatus = async (repair, status) => {
    setError('');
    try {
      await api(`/repairs/${repair.id}/status`, { method: 'POST', body: { status } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Repair marketplace</p>
          <h1 className="page-title">Get a verified technician</h1>
          <p className="page-sub">
            Describe the fault, receive a quote, follow the repair and confirm it when it is done. Technicians are
            approved by the workshop before they can quote.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="split">
        <Card title="My repair requests" icon={Wrench}>
          {repairs === null ? (
            <Loading label="Loading repairs" />
          ) : repairs.length === 0 ? (
            <Empty title="No repair requests" text="Create one using the form on this page." />
          ) : (
            <div className="stack">
              {repairs.map((repair) => (
                <div key={repair.id} className="card" style={{ padding: 14 }}>
                  <div className="between">
                    <div>
                      <p style={{ fontWeight: 600 }}>{repair.device_label}</p>
                      <p className="muted small">{repair.problem}</p>
                    </div>
                    <StatusBadge status={repair.status} />
                  </div>
                  {repair.quote_cents ? (
                    <p className="small" style={{ marginTop: 8 }}>
                      Quote: <strong>${(repair.quote_cents / 100).toFixed(2)}</strong>
                      {repair.quote_note ? ` — ${repair.quote_note}` : ''}
                    </p>
                  ) : null}
                  <div className="row" style={{ marginTop: 10 }}>
                    {technician?.status === 'approved' && repair.status === 'requested' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => quote(repair)}>
                        Send quote
                      </button>
                    ) : null}
                    {repair.status === 'quoted' ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setStatus(repair, 'accepted')}>
                        Accept quote
                      </button>
                    ) : null}
                    {['requested', 'quoted'].includes(repair.status) ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(repair, 'cancelled')}>
                        Cancel
                      </button>
                    ) : null}
                    {technician?.status === 'approved' && ['accepted', 'in_progress'].includes(repair.status) ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(repair, 'completed')}>
                        Mark completed
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="stack">
          <Card title="Request a repair">
            <form className="stack" onSubmit={create}>
              <Field label="Device">
                <input
                  className="input"
                  value={form.device_label}
                  onChange={(event) => setForm({ ...form, device_label: event.target.value })}
                  placeholder="Samsung Galaxy A15"
                  required
                />
              </Field>
              <Field label="What is wrong?">
                <textarea
                  className="textarea"
                  value={form.problem}
                  onChange={(event) => setForm({ ...form, problem: event.target.value })}
                  placeholder="Screen replaced but touch fails in a band, and the speaker is silent."
                  required
                />
              </Field>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? <span className="spinner" /> : <Wrench size={15} />}
                {busy ? 'Sending...' : 'Request a quote'}
              </button>
            </form>
          </Card>

          <Card title="Become a technician">
            {technician ? (
              <div className="stack">
                <div className="row">
                  <Badge tone={technician.status === 'approved' ? 'green' : 'warn'}>{technician.status}</Badge>
                  <span className="small muted">{technician.skills}</span>
                </div>
                <p className="hint">The workshop reviews every application before quotes are enabled.</p>
              </div>
            ) : (
              <form className="stack" onSubmit={apply}>
                <Field label="Full name">
                  <input className="input" value={application.name} onChange={(event) => setApplication({ ...application, name: event.target.value })} required />
                </Field>
                <div className="grid grid-2">
                  <Field label="City">
                    <input className="input" value={application.city} onChange={(event) => setApplication({ ...application, city: event.target.value })} placeholder="Harare" />
                  </Field>
                  <Field label="Phone">
                    <input className="input" value={application.phone} onChange={(event) => setApplication({ ...application, phone: event.target.value })} placeholder="+263 ..." />
                  </Field>
                </div>
                <Field label="Devices you repair">
                  <input className="input" value={application.skills} onChange={(event) => setApplication({ ...application, skills: event.target.value })} placeholder="Samsung, Tecno, iPhone screens" required />
                </Field>
                <button className="btn btn-ghost" type="submit" disabled={busy}>
                  Apply to join
                </button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
