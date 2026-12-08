import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowRight,
  ArrowUpDown,
  Bot,
  FolderOpen,
  HardDrive,
  KeyRound,
  Laptop,
  MapPin,
  PackageOpen,
  Radio,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Siren,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { useAuth, usePageTitle } from '../lib/auth';
import { api } from '../lib/api';
import { Badge, Card, Empty, Loading, Stat } from '../components/ui';

const QUICK = [
  { to: '/autofix', icon: Bot, title: 'Start AutoFix', text: 'Diagnose a fault and get a fix bundle.' },
  { to: '/centre/android', icon: Smartphone, title: 'Android centre', text: 'Software, battery, storage and boot.' },
  { to: '/centre/windows', icon: Laptop, title: 'Laptop centre', text: 'Windows and MacBook diagnostics.' },
  { to: '/flash', icon: RefreshCw, title: 'Flash & recovery', text: 'Corrupted firmware and lock guidance.' },
  { to: '/imei', icon: ScanLine, title: 'IMEI checker', text: 'Verify a number and read the TAC.' },
  { to: '/tracker', icon: MapPin, title: 'Device security', text: 'Register and protect your devices.' },
  { to: '/marketplace', icon: Wrench, title: 'Repairs', text: 'Request a quote from a technician.' },
  { to: '/license', icon: KeyRound, title: 'License', text: 'Plan, activations and renewals.' },
  { to: '/files', icon: FolderOpen, title: 'My files', text: 'Upload, import and export files securely.' },
  { to: '/transfers', icon: ArrowUpDown, title: 'Device transfers', text: 'Move files to or from a phone.' },
  { to: '/library', icon: HardDrive, title: 'Firmware & drivers', text: 'Official packages and driver sources.' },
  { to: '/library', icon: PackageOpen, title: 'App centre', text: 'Supported software and updates.' },
  { to: '/emergency', icon: Siren, title: 'Phone not working', text: 'Emergency triage for dead or stuck phones.' },
  { to: '/network-fix', icon: Radio, title: 'Network fix', text: 'SIM, signal, data, APN and Wi-Fi.' },
  { to: '/backup', icon: Archive, title: 'Backup & restore', text: 'Plan, verify and restore backups.' },
  { to: '/security', icon: ShieldCheck, title: 'File security', text: 'Scan results, hashes and access log.' },
  { to: '/bundles', icon: PackageOpen, title: 'Recovery bundles', text: 'Download diagnostic and repair ZIPs.' },
  { to: '/pin-recovery', icon: KeyRound, title: 'PIN recovery', text: 'Supported screen-lock recovery paths.' },
];

export default function Dashboard() {
  usePageTitle('Dashboard');
  const { user, license } = useAuth();
  const [devices, setDevices] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);

  useEffect(() => {
    api('/devices').then((data) => setDevices(data.devices)).catch(() => setDevices([]));
    api('/diagnostics').then((data) => setDiagnostics(data.diagnostics)).catch(() => setDiagnostics([]));
  }, []);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Customer dashboard</p>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0] || 'technician'}</h1>
          <p className="page-sub">Your devices, diagnostics and active plan in one place.</p>
        </div>
        <div className="row">
          {license ? (
            <Badge tone={license.status === 'active' ? 'green' : 'danger'}>
              {license.plan_name} · {license.status === 'active' ? `${license.days_left} days left` : license.status}
            </Badge>
          ) : null}
          <Link to="/autofix" className="btn btn-primary btn-sm">
            Start AutoFix <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <div className="grid grid-4">
        <Stat label="Registered devices" value={devices ? devices.length : '—'} hint="Own devices only" />
        <Stat label="Diagnostics run" value={diagnostics ? diagnostics.length : '—'} hint="Last 50 kept" />
        <Stat
          label="Plan"
          value={license?.plan_name || 'None'}
          hint={license ? `${license.activations_used}/${license.activations_limit} activations` : 'Activate a key'}
        />
        <Stat label="Status" value={license?.status === 'active' ? 'Active' : 'Inactive'} hint="License state" />
      </div>

      <div className="section">
        <h2 className="section-title">Services</h2>
        <div className="grid grid-4">
          {QUICK.map((item) => (
            <Link key={item.to} to={item.to} className="card card-hover card-link">
              <span className="card-icon">
                <item.icon size={18} />
              </span>
              <p className="card-title" style={{ marginTop: 12 }}>
                {item.title}
              </p>
              <p className="muted small">{item.text}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="section split">
        <Card title="Recent diagnostics">
          {diagnostics === null ? (
            <Loading label="Loading reports" />
          ) : diagnostics.length === 0 ? (
            <Empty title="No diagnostics yet" text="Run your first AutoFix diagnosis to see reports here." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Problem</th>
                    <th>Device</th>
                    <th>Confidence</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {diagnostics.slice(0, 6).map((row) => (
                    <tr key={row.id}>
                      <td>{row.problem?.title || row.problem?.id}</td>
                      <td className="muted">
                        {[row.brand, row.model].filter(Boolean).join(' ') || row.category}
                      </td>
                      <td>{row.confidence}%</td>
                      <td className="muted">{new Date(row.created_at).toLocaleDateString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="My devices">
          {devices === null ? (
            <Loading label="Loading devices" />
          ) : devices.length === 0 ? (
            <Empty title="No devices registered" text="Add a device in Device security to track it here." />
          ) : (
            <div className="stack">
              {devices.slice(0, 5).map((device) => (
                <div className="between" key={device.id}>
                  <div>
                    <p style={{ fontWeight: 600 }}>{device.label}</p>
                    <p className="muted small">
                      {[device.brand, device.model].filter(Boolean).join(' ') || device.category}
                    </p>
                  </div>
                  <Badge tone={device.status === 'lost' ? 'danger' : 'green'}>{device.status}</Badge>
                </div>
              ))}
              <Link to="/tracker" className="btn btn-ghost btn-sm">
                Manage devices
              </Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
