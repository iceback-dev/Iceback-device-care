import { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, Download, HardDrive, Package } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading, StatusBadge } from '../components/ui';

const TABS = [
  { id: 'firmware', label: 'Firmware' },
  { id: 'drivers', label: 'Drivers' },
  { id: 'software', label: 'App centre' },
];

const fmtBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (!value) return '—';
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(0)} MB`;
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
};

export default function Library() {
  usePageTitle('Firmware & drivers');
  const [tab, setTab] = useState('firmware');
  const [firmware, setFirmware] = useState(null);
  const [drivers, setDrivers] = useState(null);
  const [software, setSoftware] = useState(null);
  const [devices, setDevices] = useState([]);
  const [deviceId, setDeviceId] = useState('');
  const [check, setCheck] = useState(null);
  const [error, setError] = useState('');

  const load = async (selectedDevice) => {
    const query = selectedDevice ? `?device_id=${selectedDevice}` : '';
    const [firmwareData, driverData, softwareData, deviceData] = await Promise.all([
      api(`/library/firmware${query}`),
      api('/library/drivers'),
      api('/library/software'),
      api('/devices'),
    ]);
    setFirmware(firmwareData);
    setDrivers(driverData);
    setSoftware(softwareData);
    setDevices(deviceData.devices);
  };

  useEffect(() => {
    load(deviceId).catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  const checkCompatibility = async (pkg) => {
    setError('');
    setCheck(null);
    try {
      const res = await api(`/library/firmware/${pkg.id}/check`, {
        method: 'POST',
        body: { device_id: deviceId || undefined },
      });
      setCheck({ pkg, ...res });
    } catch (err) {
      setCheck({ pkg, verdict: { ok: false, reason: err.message }, steps: [] });
    }
  };

  if (!firmware || !drivers || !software) {
    return (
      <div className="container page">
        <Loading label="Loading the library" />
      </div>
    );
  }

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Library</p>
          <h1 className="page-title">Firmware, drivers &amp; apps</h1>
          <p className="page-sub">
            Official manufacturer sources only. ICEBACK links to the publisher — it never hosts or auto-installs
            firmware.
          </p>
        </div>
        <Field label="Check against device">
          <select className="select" value={deviceId} onChange={(event) => setDeviceId(event.target.value)} style={{ minWidth: 210 }}>
            <option value="">No device selected</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label} ({device.brand || device.category})
              </option>
            ))}
          </select>
        </Field>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}

      <div className="row" style={{ gap: 8, marginBottom: 18 }}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`btn btn-sm ${tab === item.id ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'firmware' ? (
        <div className="stack">
          <div className="alert alert-warn">
            <strong>Compatibility is enforced.</strong> A package that does not match your registered device is refused
            before any download step. Never flash a build from another model or region.
          </div>
          <div className="grid grid-3">
            {firmware.firmware.map((pkg) => (
              <Card key={pkg.id} title={`${pkg.manufacturer} ${pkg.model}`} icon={HardDrive}>
                <div className="row" style={{ marginBottom: 10 }}>
                  <Badge>{pkg.version}</Badge>
                  <Badge tone={pkg.signature_status === 'verified-by-source' ? 'green' : 'warn'}>
                    {pkg.signature_status === 'verified-by-source' ? 'signed source' : 'no public hash'}
                  </Badge>
                </div>
                <p className="hint">Region: {pkg.region || 'varies'}</p>
                <p className="hint">OS: {pkg.os || '—'} · Size: {fmtBytes(pkg.size_bytes)}</p>
                <p className="hint">Compatibility: {pkg.compatibility || 'check model code'}</p>
                {pkg.compatibility_check && !pkg.compatibility_check.ok ? (
                  <p className="small" style={{ color: 'var(--danger, #ff6b6b)', marginTop: 8 }}>
                    <AlertTriangle size={13} /> {pkg.compatibility_check.reason}
                  </p>
                ) : null}
                <div className="row" style={{ marginTop: 12, gap: 8 }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => checkCompatibility(pkg)}>
                    Check compatibility
                  </button>
                  <a className="btn btn-ghost btn-sm" href={pkg.source_url} target="_blank" rel="noreferrer">
                    <Download size={14} /> Official source
                  </a>
                </div>
              </Card>
            ))}
          </div>

          {check ? (
            <Card title={`Compatibility: ${check.pkg.manufacturer} ${check.pkg.model}`}>
              <StatusBadge status={check.verdict.ok ? 'approved' : 'rejected'} />
              <p className="small" style={{ marginTop: 8 }}>{check.verdict.reason}</p>
              {check.steps?.length ? (
                <ol className="stack small" style={{ marginTop: 10, paddingLeft: 18 }}>
                  {check.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              ) : null}
            </Card>
          ) : null}
        </div>
      ) : null}

      {tab === 'drivers' ? (
        <Card title="Driver centre" icon={Cpu}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Category</th>
                  <th>OS support</th>
                  <th>Source</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {drivers.drivers.map((driver) => (
                  <tr key={driver.id}>
                    <td>
                      <p style={{ fontWeight: 600 }}>{driver.name}</p>
                      <p className="hint">{driver.vendor} · {driver.version}</p>
                    </td>
                    <td className="muted small">{driver.category}</td>
                    <td className="muted small">{driver.os_support || '—'}</td>
                    <td className="muted small">{driver.source_name}</td>
                    <td>
                      <a className="btn btn-ghost btn-sm" href={driver.source_url} target="_blank" rel="noreferrer">
                        Open
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === 'software' ? (
        <div className="stack">
          <div className="alert alert-warn">
            <strong>Executable files are labelled.</strong> Anything marked EXE, APK or installer runs code on your
            device. Download only from the official source and check the publisher before installing.
          </div>
          {software.software.length === 0 ? (
            <Empty title="No software listed" text="The admin adds approved packages in the admin centre." />
          ) : (
            <div className="grid grid-3">
              {software.software.map((item) => (
                <Card key={item.id} title={item.name} icon={Package}>
                  <div className="row" style={{ marginBottom: 8 }}>
                    <Badge>{item.platform}</Badge>
                    <Badge tone={item.executable ? 'warn' : 'green'}>
                      {item.executable ? 'executable' : 'no install'}
                    </Badge>
                    {item.verified ? <Badge tone="green">verified source</Badge> : null}
                  </div>
                  <p className="hint">{item.vendor} · {item.category} · {item.file_type || '—'}</p>
                  <p className="small muted" style={{ marginTop: 6 }}>{item.notes}</p>
                  <a className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} href={item.source_url} target="_blank" rel="noreferrer">
                    Official download page
                  </a>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
