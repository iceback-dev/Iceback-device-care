import { useEffect, useState } from 'react';
import { Download, PackageOpen } from 'lucide-react';
import { api, downloadFile } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading } from '../components/ui';

const fmtBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
};

export default function Bundles() {
  usePageTitle('Recovery bundles');
  const [bundles, setBundles] = useState(null);
  const [diagnostics, setDiagnostics] = useState([]);
  const [devices, setDevices] = useState([]);
  const [diagnosticId, setDiagnosticId] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [kind, setKind] = useState('repair');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [bundleData, diagnosticData, deviceData] = await Promise.all([
      api('/bundles'),
      api('/diagnostics'),
      api('/devices'),
    ]);
    setBundles(bundleData.bundles);
    setDiagnostics(diagnosticData.diagnostics);
    setDevices(deviceData.devices);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const create = async (event) => {
    event.preventDefault();
    if (!diagnosticId) {
      setError('Choose a diagnostic report to package.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api('/bundles', {
        method: 'POST',
        body: { kind, diagnostic_id: diagnosticId, device_id: deviceId || undefined },
      });
      setNotice(`Bundle created with ${res.entries.length} files: ${res.entries.join(', ')}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async (bundle) => {
    try {
      await downloadFile(`/bundles/${bundle.id}/download`, { method: 'GET', filename: `${bundle.kind}-bundle.zip` });
    } catch (err) {
      setError(err.message);
    }
  };

  if (!bundles) {
    return (
      <div className="container page">
        <Loading label="Loading bundles" />
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Recovery bundles</p>
          <h1 className="page-title">Diagnostic &amp; repair packages</h1>
          <p className="page-sub">
            One ZIP with the report, device compatibility, logs, driver references, approved scripts and installation
            instructions.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}
      {notice ? <div className="alert alert-ok" style={{ marginBottom: 14 }}>{notice}</div> : null}

      <div className="section split">
        <Card title="Create a bundle" icon={PackageOpen}>
          {diagnostics.length === 0 ? (
            <Empty title="No diagnostic reports" text="Run AutoFix or the emergency centre first." />
          ) : (
            <form className="stack" onSubmit={create}>
              <Field label="Diagnostic report">
                <select className="select" value={diagnosticId} onChange={(event) => setDiagnosticId(event.target.value)}>
                  <option value="">Choose a report</option>
                  {diagnostics.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.problem?.title || row.problem_id} · {[row.brand, row.model].filter(Boolean).join(' ')}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Registered device (optional)">
                <select className="select" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                  <option value="">Not selected</option>
                  {devices.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Bundle kind">
                <select className="select" value={kind} onChange={(event) => setKind(event.target.value)}>
                  <option value="repair">Repair bundle</option>
                  <option value="diagnostic">Diagnostic bundle</option>
                </select>
              </Field>
              <button className="btn btn-primary" type="submit" disabled={busy}>
                {busy ? <span className="spinner" /> : <PackageOpen size={15} />}
                {busy ? 'Building…' : 'Build bundle'}
              </button>
            </form>
          )}
        </Card>

        <Card title="Bundles">
          {bundles.length === 0 ? (
            <p className="muted small">No bundles yet.</p>
          ) : (
            <div className="stack">
              {bundles.map((bundle) => (
                <div className="between" key={bundle.id}>
                  <div>
                    <p className="small" style={{ fontWeight: 600 }}>{bundle.title}</p>
                    <p className="hint">
                      {fmtBytes(bundle.size_bytes)} · {new Date(bundle.created_at).toLocaleString('en-GB')}
                    </p>
                  </div>
                  <div className="row">
                    <Badge>{bundle.kind}</Badge>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => download(bundle)}>
                      <Download size={14} /> ZIP
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
