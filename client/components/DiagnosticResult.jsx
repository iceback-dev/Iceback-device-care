import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { downloadFile } from '../lib/api';
import { Badge, RiskBadge } from './ui';

export default function DiagnosticResult({ diagnosis }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const bundle = async () => {
    if (!diagnosis?.id) return;
    setBusy(true);
    setError('');
    try {
      await downloadFile(`/diagnostics/${diagnosis.id}/bundle`, {
        method: 'GET',
        filename: `iceback-${diagnosis.problem.id}.zip`,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="between">
          <div>
            <p className="eyebrow">Diagnosis</p>
            <p className="card-title" style={{ fontSize: 18, marginTop: 6 }}>
              {diagnosis.problem.title}
            </p>
          </div>
          <RiskBadge risk={diagnosis.problem.risk} />
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <Badge>{diagnosis.confidence}% confidence</Badge>
          <Badge tone="warn">
            {[diagnosis.device.brand, diagnosis.device.model, diagnosis.device.osVersion]
              .filter(Boolean)
              .join(' ') || diagnosis.device.category}
          </Badge>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-block"
          style={{ marginTop: 16 }}
          onClick={bundle}
          disabled={busy}
        >
          {busy ? <span className="spinner" /> : <Download size={15} />}
          {busy ? 'Preparing bundle...' : 'Download fix bundle (.zip)'}
        </button>
        {error ? (
          <div className="alert alert-error" style={{ marginTop: 10 }}>
            {error}
          </div>
        ) : null}
      </div>

      <div className="card">
        <p className="card-title">Likely causes</p>
        <div className="stack" style={{ marginTop: 10 }}>
          {diagnosis.causes.map((cause) => (
            <div key={cause.key}>
              <div className="between">
                <span className="small">
                  {cause.rank}. {cause.title}
                </span>
                <span className="muted small">{cause.confidence}%</span>
              </div>
              <div className="bar">
                <i style={{ width: `${cause.confidence}%` }} />
              </div>
              <p className="muted small" style={{ marginTop: 6 }}>
                {cause.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <p className="card-title">Repair plan</p>
        <div style={{ marginTop: 8 }}>
          {diagnosis.steps.map((step, index) => (
            <div className="step" key={step.title}>
              <span className="step-num">{index + 1}</span>
              <div>
                <p style={{ fontWeight: 600 }}>{step.title}</p>
                <p className="muted small">{step.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {diagnosis.commands && diagnosis.commands.length > 0 ? (
        <div className="card">
          <p className="card-title">Commands in your bundle</p>
          <pre className="code" style={{ marginTop: 10 }}>
            {diagnosis.commands.join('\n')}
          </pre>
        </div>
      ) : null}

      {diagnosis.warnings && diagnosis.warnings.length > 0 ? (
        <div className="alert alert-warn">
          {diagnosis.warnings.map((warning) => (
            <p key={warning} style={{ marginTop: 4 }}>
              • {warning}
            </p>
          ))}
        </div>
      ) : null}

      <div className="card">
        <p className="card-title">When to escalate</p>
        <p className="muted small" style={{ marginTop: 6 }}>
          {diagnosis.escalate}
        </p>
        <Link to="/marketplace" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }}>
          Request a technician
        </Link>
      </div>

      <div className="row">
        <Badge tone="green">Saved to your diagnostics</Badge>
        <span className="hint">Report {diagnosis.id.slice(0, 8)}</span>
      </div>
    </div>
  );
}
