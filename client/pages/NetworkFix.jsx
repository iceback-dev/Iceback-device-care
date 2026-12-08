import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Field, Loading, Stat } from '../components/ui';

export default function NetworkFix() {
  usePageTitle('Network fix');
  const [guides, setGuides] = useState(null);
  const [devices, setDevices] = useState([]);
  const [history, setHistory] = useState([]);
  const [issue, setIssue] = useState('sim');
  const [answers, setAnswers] = useState({});
  const [deviceId, setDeviceId] = useState('');
  const [consent, setConsent] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [guideData, deviceData, historyData] = await Promise.all([
      api('/network/guides'),
      api('/devices'),
      api('/network/history'),
    ]);
    setGuides(guideData.guides);
    setDevices(deviceData.devices);
    setHistory(historyData.diagnostics);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const run = async (event) => {
    event.preventDefault();
    if (!consent) {
      setError('Tick the consent box: network changes are only made by you, on the device.');
      return;
    }
    setBusy(true);
    setError('');
    setReport(null);
    try {
      const res = await api('/network/diagnose', {
        method: 'POST',
        body: { issue, answers, device_id: deviceId || undefined, consent: true },
      });
      setReport(res);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!guides) {
    return (
      <div className="container page">
        <Loading label="Loading network guides" />
      </div>
    );
  }

  const guide = guides.find((item) => item.issue === issue);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Network fix centre</p>
          <h1 className="page-title">Signal, SIM, data &amp; Wi-Fi</h1>
          <p className="page-sub">
            Guided troubleshooting with a real diagnostic report. ICEBACK never changes your APN, radio or network
            settings — you apply every change yourself.
          </p>
        </div>
        <Badge>
          <Radio size={13} /> Consent required
        </Badge>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <div className="row" style={{ gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {guides.map((item) => (
          <button
            key={item.issue}
            type="button"
            className={`btn btn-sm ${issue === item.issue ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              setIssue(item.issue);
              setAnswers({});
              setReport(null);
            }}
          >
            {item.title.replace(' troubleshooting', '').replace(' diagnostics', '')}
          </button>
        ))}
      </div>

      <div className="section split">
        <Card title={guide.title} icon={Radio}>
          <form className="stack" onSubmit={run}>
            <Field label="Registered device (optional)">
              <select className="select" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                <option value="">Not registered</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.label}
                  </option>
                ))}
              </select>
            </Field>
            {guide.questions.map((question) => (
              <Field key={question.id} label={question.question}>
                <select
                  className="select"
                  value={answers[question.id] || ''}
                  onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
                >
                  <option value="">Select an answer</option>
                  {question.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
            <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span className="small">
                I understand ICEBACK does not change my device settings, and I will apply any change myself after
                reviewing it.
              </span>
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Radio size={15} />}
              {busy ? 'Running diagnostics…' : 'Run network diagnostics'}
            </button>
          </form>
        </Card>

        <div className="stack">
          <Card title="Guide steps">
            <ol className="stack small" style={{ paddingLeft: 18 }}>
              {guide.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Card>
          <Card title="Recent reports">
            {history.length === 0 ? (
              <p className="muted small">No network diagnostics yet.</p>
            ) : (
              <div className="stack">
                {history.slice(0, 6).map((item) => (
                  <div className="between" key={item.id}>
                    <span className="small">{item.summary || item.issue}</span>
                    <span className="hint">{new Date(item.created_at).toLocaleDateString('en-GB')}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {report ? (
        <div className="section">
          <Card title="Network diagnostic report">
            <div className="grid grid-3">
              <Stat label="Issue" value={report.issue} />
              <Stat label="Most likely" value={report.likely_cause} />
              <Stat label="Consent" value={report.consent_required ? 'Required' : '—'} />
            </div>
            <p className="label" style={{ marginTop: 16 }}>Findings</p>
            <ul className="stack small" style={{ paddingLeft: 18 }}>
              {report.findings.map((finding) => (
                <li key={finding}>{finding}</li>
              ))}
            </ul>
            <p className="label" style={{ marginTop: 16 }}>Steps to apply yourself</p>
            <ol className="stack small" style={{ paddingLeft: 18 }}>
              {report.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="alert alert-warn" style={{ marginTop: 14 }}>
              {report.note}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
