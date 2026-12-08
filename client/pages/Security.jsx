import { useEffect, useState } from 'react';
import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Loading, Stat } from '../components/ui';

export default function Security() {
  usePageTitle('File security');
  const [scans, setScans] = useState(null);
  const [history, setHistory] = useState([]);
  const [av, setAv] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api('/files/security/scans'), api('/files/history')])
      .then(([scanData, historyData]) => {
        setScans(scanData.scans);
        setAv(scanData.antivirus_configured);
        setHistory(historyData.history);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (!scans) {
    return (
      <div className="container page">
        <Loading label="Loading security centre" />
      </div>
    );
  }

  const flagged = scans.filter((scan) => scan.verdict !== 'clean');

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">File security centre</p>
          <h1 className="page-title">Every upload is checked</h1>
          <p className="page-sub">
            Type verification, size limits, executable detection, ZIP inspection and SHA-256 — before a file is stored
            and again whenever it is downloaded.
          </p>
        </div>
        <Badge tone={av ? 'green' : 'warn'}>
          <Lock size={13} /> {av ? 'Antivirus connected' : 'Antivirus not configured'}
        </Badge>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <div className="grid grid-4">
        <Stat label="Files scanned" value={scans.length} />
        <Stat label="Clean" value={scans.filter((scan) => scan.verdict === 'clean').length} />
        <Stat label="Warnings" value={scans.filter((scan) => scan.verdict === 'warning').length} />
        <Stat label="Blocked" value={scans.filter((scan) => scan.verdict === 'blocked').length} />
      </div>

      <div className="section split">
        <Card title="Security policy" icon={ShieldCheck}>
          <ul className="stack small" style={{ paddingLeft: 18 }}>
            <li>Uploads are limited to approved document, image, archive and firmware formats.</li>
            <li>Executables (.exe, .msi, .apk, .bat, .sh) are flagged, and can never be executed by ICEBACK.</li>
            <li>ZIP archives are inspected without extraction; traversal paths are rejected.</li>
            <li>Every stored file keeps its SHA-256 checksum, shown in My Files.</li>
            <li>Files are stored privately per account and served only through authenticated downloads or 10-minute links.</li>
            <li>
              {av
                ? 'An antivirus endpoint is configured, so uploads are also queued for remote scanning.'
                : 'No antivirus endpoint is configured — static checks run, but remote malware scanning is not active.'}
            </li>
          </ul>
        </Card>

        <Card title="Flagged uploads" icon={ShieldAlert}>
          {flagged.length === 0 ? (
            <Empty title="No warnings" text="Nothing suspicious has been uploaded on this account." />
          ) : (
            <div className="stack">
              {flagged.map((scan) => (
                <div key={scan.id} className="card" style={{ padding: 12 }}>
                  <div className="between">
                    <span className="small">{scan.name || scan.file_id}</span>
                    <Badge tone="danger">{scan.verdict}</Badge>
                  </div>
                  <div className="stack" style={{ marginTop: 8 }}>
                    {(scan.checks || [])
                      .filter((check) => !check.pass)
                      .map((check) => (
                        <p key={check.id} className="hint">
                          {check.label}: {check.detail}
                        </p>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="section">
        <Card title="Scan log">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File</th>
                  <th>Verdict</th>
                  <th>SHA-256</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {scans.slice(0, 20).map((scan) => (
                  <tr key={scan.id}>
                    <td>{scan.name || '—'}</td>
                    <td>
                      <Badge tone={scan.verdict === 'clean' ? 'green' : 'danger'}>{scan.verdict}</Badge>
                    </td>
                    <td className="mono small muted">{scan.sha256?.slice(0, 24)}…</td>
                    <td className="muted small">{new Date(scan.created_at).toLocaleString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="section">
        <Card title="File access history">
          {history.length === 0 ? (
            <p className="muted small">No access recorded yet.</p>
          ) : (
            <div className="stack">
              {history.slice(0, 12).map((entry) => (
                <div className="between" key={entry.id}>
                  <span className="small">
                    {entry.action} {entry.name ? `· ${entry.name}` : ''}
                  </span>
                  <span className="hint">{new Date(entry.created_at).toLocaleString('en-GB')}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
