import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api, downloadFile } from '../lib/api';
import { Badge, Card, Field } from './ui';

const STATUS_LABEL = {
  'update-available': 'Update available',
  'up-to-date': 'Already on the target version',
  ahead: 'Installed version is newer than the target',
  'check-required': 'Check the installed version first',
};

export default function UpdatePlanner({ category = 'android' }) {
  const [catalog, setCatalog] = useState(null);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [currentVersion, setCurrentVersion] = useState('');
  const [targetVersion, setTargetVersion] = useState('');
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/catalog')
      .then(setCatalog)
      .catch(() => setError('Could not load the device catalogue.'));
  }, []);

  const brands = catalog?.brands?.[category] || [];
  const models = brand ? catalog?.models?.[brand] || [] : [];

  const build = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setPlan(null);
    try {
      const data = await api('/updates/plan', {
        method: 'POST',
        body: { brand, model, category, currentVersion, targetVersion },
      });
      setPlan(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      await downloadFile('/updates/bundle', {
        body: { brand, model, category, currentVersion, targetVersion },
        filename: `iceback-update-${(model || brand || 'device').replace(/\s+/g, '-').toLowerCase()}.zip`,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Software update planner" icon={RefreshCw}>
      <form className="stack" onSubmit={build}>
        <div className="grid grid-2">
          <Field label="Brand">
            <select
              className="select"
              value={brand}
              onChange={(event) => {
                setBrand(event.target.value);
                setModel('');
                setPlan(null);
              }}
            >
              <option value="">Select brand</option>
              {brands.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Model">
            <select className="select" value={model} onChange={(event) => setModel(event.target.value)} disabled={!models.length}>
              <option value="">Select model</option>
              {models.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Installed version" hint="Settings > About phone / About this Mac">
            <input className="input" value={currentVersion} onChange={(event) => setCurrentVersion(event.target.value)} placeholder="Android 13" />
          </Field>
          <Field label="Target version" hint="Leave empty if you do not know it yet.">
            <input className="input" value={targetVersion} onChange={(event) => setTargetVersion(event.target.value)} placeholder="Android 14" />
          </Field>
        </div>

        {error ? <div className="alert alert-error">{error}</div> : null}

        <button className="btn btn-primary" type="submit" disabled={busy || !brand || !model}>
          {busy ? <span className="spinner" /> : <RefreshCw size={15} />}
          {busy ? 'Checking...' : 'Build update plan'}
        </button>
      </form>

      {plan ? (
        <div className="stack" style={{ marginTop: 16 }}>
          <div className="row">
            <Badge tone={plan.status === 'update-available' ? 'warn' : 'green'}>
              {STATUS_LABEL[plan.status] || plan.status}
            </Badge>
            <Badge tone="green">Official channel</Badge>
          </div>
          <div className="alert alert-ok">
            <p style={{ fontWeight: 600 }}>{plan.source.tool}</p>
            <p className="small">
              <a href={plan.source.portal} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
                {plan.source.portal}
              </a>
            </p>
            <p className="small muted" style={{ marginTop: 4 }}>{plan.source.note}</p>
          </div>
          <div>
            {plan.steps.map((step, index) => (
              <div className="step" key={step.title}>
                <span className="step-num">{index + 1}</span>
                <div>
                  <p style={{ fontWeight: 600 }}>{step.title}</p>
                  <p className="muted small">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-ghost" onClick={download} disabled={busy}>
            <Download size={15} /> Download update bundle
          </button>
        </div>
      ) : null}
    </Card>
  );
}
