import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Field, Loading, StatusBadge } from '../components/ui';

const LOCK_TYPES = [
  { value: 'pin', label: 'PIN' },
  { value: 'password', label: 'Password' },
  { value: 'pattern', label: 'Pattern' },
  { value: 'passcode', label: 'Passcode (iPhone)' },
];

export default function PinRecovery() {
  usePageTitle('Screen PIN recovery');
  const [methods, setMethods] = useState(null);
  const [policy, setPolicy] = useState([]);
  const [devices, setDevices] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ brand: '', model: '', method: '', lock_type: 'pin', device_id: '', note: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    const [methodData, deviceData, requestData] = await Promise.all([
      api('/pin/methods'),
      api('/devices'),
      api('/pin/requests'),
    ]);
    setMethods(methodData.methods);
    setPolicy(methodData.policy);
    setDevices(deviceData.devices);
    setRequests(requestData.requests);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setReport(null);
    try {
      const res = await api('/pin/requests', { method: 'POST', body: form });
      setReport(res.report);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const setStatus = async (request, status) => {
    try {
      await api(`/pin/requests/${request.id}/status`, { method: 'POST', body: { status } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!methods) {
    return (
      <div className="container page">
        <Loading label="Loading PIN recovery" />
      </div>
    );
  }

  const selected = methods.find((method) => method.code === form.method);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Screen lock centre</p>
          <h1 className="page-title">PIN &amp; passcode recovery</h1>
          <p className="page-sub">
            Supported, honest recovery paths for Android and iPhone. An IMEI can never reveal or replace a screen PIN,
            and ICEBACK never bypasses FRP or Activation Lock.
          </p>
        </div>
        <Badge tone="warn">
          <ShieldAlert size={13} /> Ownership required
        </Badge>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <div className="alert alert-warn" style={{ marginBottom: 18 }}>
        {policy.map((line) => (
          <p key={line} className="small">
            {line}
          </p>
        ))}
      </div>

      <div className="section split">
        <Card title="Start a recovery request" icon={KeyRound}>
          <form className="stack" onSubmit={submit}>
            <div className="row" style={{ gap: 10 }}>
              <Field label="Manufacturer">
                <input className="input" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="Samsung" />
              </Field>
              <Field label="Model">
                <input className="input" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} placeholder="Galaxy A15" />
              </Field>
            </div>
            <Field label="Registered device (optional)">
              <select className="select" value={form.device_id} onChange={(event) => setForm({ ...form, device_id: event.target.value })}>
                <option value="">Not registered</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.label} ({device.brand || device.category})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Lock type">
              <select className="select" value={form.lock_type} onChange={(event) => setForm({ ...form, lock_type: event.target.value })}>
                {LOCK_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Recovery path">
              <select className="select" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}>
                <option value="">Choose a path</option>
                {methods.map((method) => (
                  <option key={method.code} value={method.code}>
                    {method.title}
                  </option>
                ))}
              </select>
            </Field>
            {selected ? (
              <div className="alert alert-warn">
                <p className="small">
                  <strong>Data loss:</strong> {selected.data_loss}
                </p>
                {selected.requires_unlocked ? <p className="small">This path needs the device unlocked with the current PIN.</p> : null}
              </div>
            ) : null}
            <Field label="Anything we should know?">
              <textarea className="input" rows={2} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </Field>
            <button className="btn btn-primary" type="submit">
              Create recovery request
            </button>
          </form>
        </Card>

        <Card title="My recovery requests">
          {requests.length === 0 ? (
            <p className="muted small">No requests yet.</p>
          ) : (
            <div className="stack">
              {requests.map((request) => (
                <div key={request.id} className="card" style={{ padding: 12 }}>
                  <div className="between">
                    <div>
                      <p className="small" style={{ fontWeight: 600 }}>
                        {request.brand} {request.model}
                      </p>
                      <p className="hint">
                        {request.lock_type} · {new Date(request.created_at).toLocaleString('en-GB')}
                      </p>
                    </div>
                    <StatusBadge status={request.status} />
                  </div>
                  <div className="row" style={{ marginTop: 8, gap: 6 }}>
                    {request.status !== 'resolved' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(request, 'resolved')}>
                        Mark resolved
                      </button>
                    ) : null}
                    {request.status !== 'cancelled' && request.status !== 'resolved' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(request, 'cancelled')}>
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {report ? (
        <div className="section">
          <Card title={`Recovery report: ${report.method_title}`}>
            <div className="row" style={{ marginBottom: 10 }}>
              <Badge>{report.lock_type}</Badge>
              <Badge tone="warn">Data loss: {report.data_loss}</Badge>
            </div>
            <ol className="stack small" style={{ paddingLeft: 18 }}>
              {report.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="alert alert-warn" style={{ marginTop: 14 }}>
              {report.warnings.map((warning) => (
                <p key={warning} className="small">
                  {warning}
                </p>
              ))}
            </div>
            <div className="row" style={{ marginTop: 14, gap: 8 }}>
              <Link className="btn btn-ghost btn-sm" to="/marketplace">
                Request technician help
              </Link>
              <Link className="btn btn-ghost btn-sm" to="/flash">
                Flash &amp; recovery pro
              </Link>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
