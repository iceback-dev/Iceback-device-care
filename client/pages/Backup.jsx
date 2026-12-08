import { useEffect, useState } from 'react';
import { Archive, History, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading, StatusBadge } from '../components/ui';

export default function Backup() {
  usePageTitle('Backup & restore');
  const [scopes, setScopes] = useState(null);
  const [limits, setLimits] = useState([]);
  const [jobs, setJobs] = useState({ backups: [], restores: [] });
  const [devices, setDevices] = useState([]);
  const [files, setFiles] = useState([]);
  const [selected, setSelected] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [fileId, setFileId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    const [scopeData, jobData, deviceData, fileData] = await Promise.all([
      api('/backup/scopes'),
      api('/backup/jobs'),
      api('/devices'),
      api('/files'),
    ]);
    setScopes(scopeData.scopes);
    setLimits(scopeData.limits);
    setJobs(jobData);
    setDevices(deviceData.devices);
    setFiles(fileData.files);
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  const toggle = (code) => {
    setSelected(selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code]);
  };

  const createJob = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api('/backup/jobs', {
        method: 'POST',
        body: { scopes: selected, device_id: deviceId || undefined, file_id: fileId || undefined },
      });
      setNotice(
        `Backup job created. Restorable: ${res.what_can_be_restored.map((item) => item.scope).join(', ')}.`
      );
      setSelected([]);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const complete = async (job) => {
    if (!fileId) {
      setError('Choose the uploaded archive in the "Backup archive" field first.');
      return;
    }
    try {
      const res = await api(`/backup/jobs/${job.id}/complete`, { method: 'POST', body: { file_id: fileId } });
      setNotice(res.verification.detail);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const restore = async (job) => {
    try {
      const res = await api(`/backup/jobs/${job.id}/restore`, { method: 'POST', body: {} });
      setNotice(`Restore planned: ${res.steps[0]}`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!scopes) {
    return (
      <div className="container page">
        <Loading label="Loading backup centre" />
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Backup centre</p>
          <h1 className="page-title">Backup &amp; restore</h1>
          <p className="page-sub">
            Prepare a backup, verify its checksum and restore it with the manufacturer tool. Anything deleted or
            overwritten before the backup cannot be promised back.
          </p>
        </div>
        <Badge>
          <Archive size={13} /> SHA-256 verified
        </Badge>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}
      {notice ? <div className="alert alert-ok" style={{ marginBottom: 14 }}>{notice}</div> : null}

      <div className="section split">
        <Card title="Plan a backup">
          <form className="stack" onSubmit={createJob}>
            <Field label="Device">
              <select className="select" value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                <option value="">No device selected</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="stack">
              <p className="label">What to back up</p>
              {scopes.map((scope) => (
                <label key={scope.code} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={selected.includes(scope.code)} onChange={() => toggle(scope.code)} />
                  <span>
                    <span className="small" style={{ fontWeight: 600 }}>{scope.label}</span>
                    <span className="hint" style={{ display: 'block' }}>{scope.note}</span>
                  </span>
                </label>
              ))}
            </div>
            <Field label="Backup archive (optional)" hint="Upload the archive in My Files first, then attach it here.">
              <select className="select" value={fileId} onChange={(event) => setFileId(event.target.value)}>
                <option value="">Not attached</option>
                {files
                  .filter((file) => file.ext === 'zip')
                  .map((file) => (
                    <option key={file.id} value={file.id}>
                      {file.name}
                    </option>
                  ))}
              </select>
            </Field>
            <button className="btn btn-primary" type="submit" disabled={selected.length === 0}>
              Create backup job
            </button>
          </form>
        </Card>

        <Card title="What cannot be restored" icon={History}>
          <ul className="stack small" style={{ paddingLeft: 18 }}>
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="section split">
        <Card title="Backups">
          {jobs.backups.length === 0 ? (
            <Empty title="No backups yet" text="Plan a backup above, then attach the archive to complete it." />
          ) : (
            <div className="stack">
              {jobs.backups.map((job) => (
                <div key={job.id} className="card" style={{ padding: 14 }}>
                  <div className="between">
                    <div>
                      <p style={{ fontWeight: 600 }}>{job.scope.split(',').join(' · ')}</p>
                      <p className="hint">
                        {new Date(job.created_at).toLocaleString('en-GB')} · {job.size_bytes || 0} bytes
                      </p>
                    </div>
                    <div className="row">
                      <StatusBadge status={job.status} />
                      {job.verified ? <Badge tone="green">verified</Badge> : null}
                    </div>
                  </div>
                  <div className="row" style={{ marginTop: 10, gap: 8 }}>
                    {job.status !== 'completed' ? (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => complete(job)}>
                        Attach archive &amp; verify
                      </button>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => restore(job)}>
                        <RotateCcw size={14} /> Plan restore
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Restores">
          {jobs.restores.length === 0 ? (
            <p className="muted small">No restore jobs yet.</p>
          ) : (
            <div className="stack">
              {jobs.restores.map((job) => (
                <div className="between" key={job.id}>
                  <div>
                    <p className="small">Restore {job.id.slice(0, 8)}</p>
                    <p className="hint">{new Date(job.created_at).toLocaleDateString('en-GB')}</p>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
