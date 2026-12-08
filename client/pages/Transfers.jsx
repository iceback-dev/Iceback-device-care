import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading, Stat, StatusBadge } from '../components/ui';

const fmtBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
};

export default function Transfers() {
  usePageTitle('Device transfers');
  const [data, setData] = useState(null);
  const [methods, setMethods] = useState([]);
  const [devices, setDevices] = useState([]);
  const [files, setFiles] = useState([]);
  const [form, setForm] = useState({ device_id: '', method: 'android_usb', direction: 'export', file_ids: [] });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [transferData, methodData, deviceData, fileData] = await Promise.all([
      api('/transfers'),
      api('/transfers/methods'),
      api('/devices'),
      api('/files'),
    ]);
    setData(transferData);
    setMethods(methodData.methods);
    setDevices(deviceData.devices);
    setFiles(fileData.files);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api('/transfers', { method: 'POST', body: form });
      setNotice('Transfer prepared. Approve it below before anything is sent to the device.');
      setForm({ ...form, file_ids: [] });
      await load();
      return res;
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const consent = async (transfer, approve) => {
    try {
      await api(`/transfers/${transfer.id}/consent`, { method: 'POST', body: { approve } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const reportResult = async (transfer, success) => {
    let reason = '';
    if (!success) {
      reason = window.prompt('What failed on the device?') || 'Transfer failed on the device.';
    }
    try {
      await api(`/transfers/${transfer.id}/result`, { method: 'POST', body: { success, reason } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!data) {
    return (
      <div className="container page">
        <Loading label="Loading transfer centre" />
      </div>
    );
  }

  const toggleFile = (fileId) => {
    const selected = form.file_ids.includes(fileId)
      ? form.file_ids.filter((id) => id !== fileId)
      : [...form.file_ids, fileId];
    setForm({ ...form, file_ids: selected });
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Transfer centre</p>
          <h1 className="page-title">Phone → computer transfers</h1>
          <p className="page-sub">
            ICEBACK prepares the files and the exact steps. The device authorises every write — nothing is pushed
            silently, and every transfer needs your approval first.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}
      {notice ? <div className="alert alert-ok" style={{ marginBottom: 14 }}>{notice}</div> : null}

      <div className="grid grid-4">
        <Stat label="Transfers" value={data.stats.total} />
        <Stat label="Completed" value={data.stats.completed} hint={`${data.stats.failed} failed`} />
        <Stat label="Awaiting consent" value={data.stats.awaiting_consent} />
        <Stat label="Data prepared" value={fmtBytes(data.stats.bytes)} />
      </div>

      <div className="section split">
        <Card title="New transfer" icon={ArrowUpFromLine}>
          <form className="stack" onSubmit={create}>
            <Field label="Device">
              <select className="select" value={form.device_id} onChange={(event) => setForm({ ...form, device_id: event.target.value })}>
                <option value="">No device selected</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.label} ({device.category})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Direction">
              <select className="select" value={form.direction} onChange={(event) => setForm({ ...form, direction: event.target.value })}>
                <option value="export">Export to device</option>
                <option value="import">Import from device</option>
              </select>
            </Field>
            <Field label="Method" hint="Authorized companion apps and manufacturer integrations only.">
              <select className="select" value={form.method} onChange={(event) => setForm({ ...form, method: event.target.value })}>
                {methods.map((method) => (
                  <option key={method.code} value={method.code}>
                    {method.label}
                  </option>
                ))}
              </select>
            </Field>

            {form.direction === 'export' ? (
              <div className="stack">
                <p className="label">Files to send</p>
                {files.length === 0 ? (
                  <p className="muted small">Upload a file first in My Files.</p>
                ) : (
                  files.slice(0, 12).map((file) => (
                    <label key={file.id} className="row" style={{ gap: 8 }}>
                      <input
                        type="checkbox"
                        checked={form.file_ids.includes(file.id)}
                        onChange={() => toggleFile(file.id)}
                      />
                      <span className="small">{file.name}</span>
                      <span className="hint">{fmtBytes(file.size_bytes)}</span>
                    </label>
                  ))
                )}
              </div>
            ) : (
              <p className="hint">
                Import mode gives you the exact steps to pull files from the device, then you upload them into My Files
                to keep a copy.
              </p>
            )}

            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <ArrowDownToLine size={15} />}
              {busy ? 'Preparing…' : 'Prepare transfer'}
            </button>
          </form>
        </Card>

        <Card title="Transfers" icon={ArrowDownToLine}>
          {data.transfers.length === 0 ? (
            <Empty title="No transfers yet" text="Prepare a transfer and approve it to see it here." />
          ) : (
            <div className="stack">
              {data.transfers.map((transfer) => (
                <div key={transfer.id} className="card" style={{ padding: 14 }}>
                  <div className="between">
                    <div>
                      <p style={{ fontWeight: 600 }}>{transfer.method_label}</p>
                      <p className="hint">
                        {transfer.direction === 'import' ? 'Import from device' : 'Export to device'} ·{' '}
                        {transfer.item_count} file(s) · {fmtBytes(transfer.total_bytes)}
                      </p>
                    </div>
                    <StatusBadge status={transfer.status} />
                  </div>
                  <pre className="code small" style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>
                    {transfer.instructions}
                  </pre>
                  {transfer.failure_reason ? (
                    <p className="small" style={{ color: 'var(--danger, #ff6b6b)', marginTop: 8 }}>
                      Failed: {transfer.failure_reason}
                    </p>
                  ) : null}
                  <div className="row" style={{ marginTop: 10, gap: 8 }}>
                    {transfer.status === 'awaiting_consent' ? (
                      <>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => consent(transfer, true)}>
                          <CheckCircle2 size={14} /> Approve transfer
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => consent(transfer, false)}>
                          <XCircle size={14} /> Decline
                        </button>
                      </>
                    ) : null}
                    {transfer.status === 'ready' ? (
                      <>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => reportResult(transfer, true)}>
                          It worked
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => reportResult(transfer, false)}>
                          It failed
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="section">
        <Card title="Transfer history">
          {data.history.length === 0 ? (
            <p className="muted small">No history yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Detail</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {data.history.slice(0, 20).map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <Badge tone={entry.event === 'failed' ? 'danger' : 'green'}>{entry.event}</Badge>
                      </td>
                      <td className="muted small">{entry.detail}</td>
                      <td className="muted small">{new Date(entry.created_at).toLocaleString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
