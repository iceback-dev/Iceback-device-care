import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Siren } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Field, Loading, RiskBadge, StatusBadge } from '../components/ui';

const CATEGORIES = [
  { id: 'android', label: 'Android phone' },
  { id: 'iphone', label: 'iPhone' },
  { id: 'windows', label: 'Windows laptop' },
  { id: 'macbook', label: 'MacBook' },
];

export default function Emergency() {
  usePageTitle('Phone not working');
  const [problems, setProblems] = useState(null);
  const [devices, setDevices] = useState([]);
  const [logs, setLogs] = useState([]);
  const [form, setForm] = useState({ problem_key: '', category: 'android', brand: '', model: '', notes: '', device_id: '' });
  const [logForm, setLogForm] = useState({ name: 'diagnostic-log.txt', content: '' });
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [problemData, deviceData, logData] = await Promise.all([
      api('/emergency/problems'),
      api('/devices'),
      api('/emergency/logs'),
    ]);
    setProblems(problemData.problems);
    setDevices(deviceData.devices);
    setLogs(logData.logs);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const uploadLog = async (event) => {
    event.preventDefault();
    if (!logForm.content.trim()) return;
    try {
      await api('/emergency/logs', { method: 'POST', body: logForm });
      setLogForm({ name: 'diagnostic-log.txt', content: '' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const diagnose = async (event) => {
    event.preventDefault();
    if (!form.problem_key) {
      setError('Choose the problem first.');
      return;
    }
    setBusy(true);
    setError('');
    setReport(null);
    try {
      const res = await api('/emergency/diagnose', { method: 'POST', body: form });
      setReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!problems) {
    return (
      <div className="container page">
        <Loading label="Loading emergency triage" />
      </div>
    );
  }

  const selected = problems.find((item) => item.key === form.problem_key);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Emergency centre</p>
          <h1 className="page-title">Phone not working?</h1>
          <p className="page-sub">
            Pick the symptom, attach a diagnostic log if you have one, and get a ranked diagnosis with the repair
            options that actually apply.
          </p>
        </div>
        <Badge tone="danger">
          <Siren size={13} /> Triage
        </Badge>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <div className="grid grid-4 section" style={{ marginTop: 0 }}>
        {problems.map((problem) => (
          <button
            key={problem.key}
            type="button"
            className={`card card-hover ${form.problem_key === problem.key ? 'card-link' : ''}`}
            style={{
              textAlign: 'left',
              borderColor: form.problem_key === problem.key ? 'var(--green)' : undefined,
            }}
            onClick={() => setForm({ ...form, problem_key: problem.key, category: problem.categories[0] })}
          >
            <div className="between">
              <p className="card-title">{problem.title}</p>
              <RiskBadge risk={problem.risk} />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              {problem.categories.join(' · ')}
            </p>
          </button>
        ))}
      </div>

      <div className="section split">
        <Card title="Run the emergency diagnosis">
          <form className="stack" onSubmit={diagnose}>
            <Field label="Platform">
              <select className="select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {CATEGORIES.filter((item) => !selected || selected.categories.includes(item.id)).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Registered device (optional)">
              <select className="select" value={form.device_id} onChange={(event) => setForm({ ...form, device_id: event.target.value })}>
                <option value="">Not registered</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.label} ({device.category})
                  </option>
                ))}
              </select>
            </Field>
            <div className="row" style={{ gap: 10 }}>
              <Field label="Brand">
                <input className="input" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="Samsung" />
              </Field>
              <Field label="Model">
                <input className="input" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} placeholder="Galaxy A15" />
              </Field>
            </div>
            <Field label="What is happening?" hint="Exact wording helps: when it started, what you see on screen.">
              <textarea className="input" rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </Field>
            <button className="btn btn-primary" type="submit" disabled={busy || !form.problem_key}>
              {busy ? <span className="spinner" /> : <AlertTriangle size={15} />}
              {busy ? 'Diagnosing…' : 'Diagnose now'}
            </button>
          </form>
        </Card>

        <div className="stack">
          <Card title="Diagnostic logs">
            <form className="stack" onSubmit={uploadLog}>
              <Field label="Log file name">
                <input className="input" value={logForm.name} onChange={(event) => setLogForm({ ...logForm, name: event.target.value })} />
              </Field>
              <Field label="Paste the log" hint="adb logcat output, a crash report or the flash tool error.">
                <textarea className="input" rows={4} value={logForm.content} onChange={(event) => setLogForm({ ...logForm, content: event.target.value })} />
              </Field>
              <button className="btn btn-ghost btn-sm" type="submit">
                Attach log
              </button>
            </form>
            <div className="stack" style={{ marginTop: 12 }}>
              {logs.length === 0 ? (
                <p className="muted small">No logs attached yet.</p>
              ) : (
                logs.slice(0, 5).map((log) => (
                  <div className="between" key={log.id}>
                    <span className="small">{log.name}</span>
                    <span className="hint mono">{log.sha256?.slice(0, 10)}…</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {report ? (
        <div className="section stack">
          <Card title={`Diagnosis: ${report.problem?.title}`}>
            <div className="row" style={{ marginBottom: 12 }}>
              <Badge tone="green">{report.confidence}% confidence</Badge>
              <RiskBadge risk={report.problem?.risk} />
              <StatusBadge status={report.matchedBy === 'selected' ? 'confirmed' : 'pending'} />
            </div>
            <p className="label">Ranked causes</p>
            <div className="stack">
              {report.causes.map((cause) => (
                <div key={cause.key} className="between">
                  <div>
                    <p style={{ fontWeight: 600 }}>
                      {cause.rank}. {cause.title}
                    </p>
                    <p className="muted small">{cause.detail}</p>
                  </div>
                  <Badge>{cause.confidence}%</Badge>
                </div>
              ))}
            </div>
            {report.emergency?.extra_steps?.length ? (
              <>
                <p className="label" style={{ marginTop: 16 }}>Emergency steps</p>
                <ol className="stack small" style={{ paddingLeft: 18 }}>
                  {report.emergency.extra_steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </>
            ) : null}
            <p className="label" style={{ marginTop: 16 }}>Repair plan</p>
            <div className="stack">
              {report.steps.map((step, index) => (
                <div key={step.title} className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                  <span className="step-num">{index + 1}</span>
                  <div>
                    <p style={{ fontWeight: 600 }}>{step.title}</p>
                    <p className="muted small">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
              <Link className="btn btn-primary btn-sm" to="/bundles">
                Create recovery bundle
              </Link>
              <Link className="btn btn-ghost btn-sm" to="/marketplace">
                Book a technician
              </Link>
              <Link className="btn btn-ghost btn-sm" to="/flash">
                Flash &amp; recovery
              </Link>
            </div>
            {report.warnings?.length ? (
              <div className="alert alert-warn" style={{ marginTop: 14 }}>
                {report.warnings.map((warning) => (
                  <p key={warning} className="small">
                    {warning}
                  </p>
                ))}
              </div>
            ) : null}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
