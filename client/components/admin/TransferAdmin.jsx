import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Badge, Card, Field, Loading, Stat, StatusBadge } from '../ui';

const fmtBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
};

export default function TransferAdmin({ onChanged }) {
  const [overview, setOverview] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [av, setAv] = useState(false);
  const [firmware, setFirmware] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [byMethod, setByMethod] = useState([]);
  const [limitMb, setLimitMb] = useState('25');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    const [overviewData, alertData, firmwareData, transferData] = await Promise.all([
      api('/admin/centre/overview'),
      api('/admin/centre/security-alerts'),
      api('/admin/centre/firmware'),
      api('/admin/centre/transfers'),
    ]);
    setOverview(overviewData);
    setAlerts(alertData.alerts);
    setAv(alertData.antivirus_configured);
    setFirmware(firmwareData.firmware);
    setTransfers(transferData.transfers);
    setByMethod(transferData.by_method);
    setLimitMb(String(Math.round((overviewData.upload_limit_bytes || 0) / 1024 / 1024)));
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setFirmwareStatus = async (pkg, status) => {
    try {
      await api(`/admin/centre/firmware/${pkg.id}/status`, { method: 'POST', body: { status } });
      await load();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err.message);
    }
  };

  const saveLimit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const bytes = Math.round(Number(limitMb) * 1024 * 1024);
      const res = await api('/admin/centre/limits', { method: 'POST', body: { max_upload_bytes: bytes } });
      setNotice(`Upload limit set to ${fmtBytes(res.max_upload_bytes)}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!overview) return <Loading label="Loading transfer centre admin" />;

  return (
    <div className="stack">
      {error ? <div className="alert alert-error">{error}</div> : null}
      {notice ? <div className="alert alert-ok">{notice}</div> : null}

      <div className="grid grid-4">
        <Stat label="Customer files" value={overview.files} hint={`${fmtBytes(overview.storage_bytes)} stored`} />
        <Stat label="Transfers" value={overview.transfers} hint={`${overview.transfers_completed} completed`} />
        <Stat label="Firmware" value={overview.firmware} hint={`${overview.firmware_pending} awaiting approval`} />
        <Stat label="Security alerts" value={alerts.length} hint={av ? 'Antivirus connected' : 'Static checks only'} />
      </div>

      <Card title="Firmware approval queue">
        {firmware.length === 0 ? (
          <p className="muted small">No firmware packages yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Package</th>
                  <th>Source</th>
                  <th>Signature</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {firmware.map((pkg) => (
                  <tr key={pkg.id}>
                    <td>
                      <p style={{ fontWeight: 600 }}>
                        {pkg.manufacturer} {pkg.model}
                      </p>
                      <p className="hint">{pkg.version}</p>
                    </td>
                    <td className="muted small">{pkg.source_name}</td>
                    <td>
                      <Badge tone={pkg.signature_status === 'verified-by-source' ? 'green' : 'warn'}>
                        {pkg.signature_status}
                      </Badge>
                    </td>
                    <td>
                      <StatusBadge status={pkg.status} />
                    </td>
                    <td>
                      <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                        {pkg.status !== 'approved' ? (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFirmwareStatus(pkg, 'approved')}>
                            Approve
                          </button>
                        ) : null}
                        {pkg.status !== 'rejected' ? (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFirmwareStatus(pkg, 'rejected')}>
                            Reject
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="split">
        <Card title="Upload limits">
          <form className="stack" onSubmit={saveLimit}>
            <Field label="Maximum upload size (MB)" hint="Applies to every customer upload. Executables are still blocked.">
              <input className="input" type="number" min="1" max="200" value={limitMb} onChange={(event) => setLimitMb(event.target.value)} />
            </Field>
            <button className="btn btn-primary btn-sm" type="submit">
              Save limit
            </button>
          </form>
        </Card>

        <Card title="Transfer statistics">
          {byMethod.length === 0 ? (
            <p className="muted small">No transfers recorded yet.</p>
          ) : (
            <div className="stack">
              {byMethod.map((row) => (
                <div className="between" key={row.method}>
                  <span className="small">{row.method}</span>
                  <Badge>{row.total}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="File security alerts">
        {alerts.length === 0 ? (
          <p className="muted small">No flagged uploads.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Customer</th>
                  <th>Verdict</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {alerts.slice(0, 20).map((alert) => (
                  <tr key={alert.id}>
                    <td>{alert.name || alert.file_id}</td>
                    <td className="muted small">{alert.user_name || '—'}</td>
                    <td>
                      <Badge tone="danger">{alert.verdict}</Badge>
                    </td>
                    <td className="muted small">{new Date(alert.created_at).toLocaleString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Recent transfers">
        {transfers.length === 0 ? (
          <p className="muted small">No transfers yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Direction</th>
                  <th>Status</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {transfers.slice(0, 20).map((transfer) => (
                  <tr key={transfer.id}>
                    <td>{transfer.user_name || '—'}</td>
                    <td className="muted small">{transfer.method}</td>
                    <td className="muted small">{transfer.direction}</td>
                    <td>
                      <StatusBadge status={transfer.status} />
                    </td>
                    <td className="muted small">{new Date(transfer.created_at).toLocaleString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
