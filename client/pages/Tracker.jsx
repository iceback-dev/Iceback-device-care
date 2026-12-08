import { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading } from '../components/ui';

const CATEGORIES = [
  { value: 'android', label: 'Android phone' },
  { value: 'iphone', label: 'iPhone' },
  { value: 'windows', label: 'Windows laptop' },
  { value: 'macbook', label: 'MacBook' },
];

function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot share a location.'));
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => reject(new Error('Location permission was not granted.')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export default function Tracker() {
  usePageTitle('Device security');
  const [devices, setDevices] = useState(null);
  const [form, setForm] = useState({ label: '', category: 'android', brand: '', model: '', os_version: '', tracking_consent: true });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api('/devices').then((data) => setDevices(data.devices)).catch(() => setDevices([]));

  useEffect(() => {
    load();
  }, []);

  const add = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/devices', { method: 'POST', body: form });
      setForm({ label: '', category: 'android', brand: '', model: '', os_version: '', tracking_consent: true });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const checkIn = async (device) => {
    setError('');
    try {
      const coords = await locate();
      await api(`/devices/${device.id}/checkin`, { method: 'POST', body: coords });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const setStatus = async (device, status) => {
    setError('');
    try {
      await api(`/devices/${device.id}`, { method: 'PATCH', body: { status } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (device) => {
    setError('');
    try {
      await api(`/devices/${device.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Device security</p>
          <h1 className="page-title">Your devices, your consent</h1>
          <p className="page-sub">
            Register the devices you own, record consent, and share a location only when you choose to check in. ICEBACK
            never tracks a device silently and never tracks someone else's phone.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="split">
        <div className="stack">
          <Card title="Registered devices" icon={MapPin}>
            {devices === null ? (
              <Loading label="Loading devices" />
            ) : devices.length === 0 ? (
              <Empty title="No devices yet" text="Add your first device using the form on this page." />
            ) : (
              <div className="stack">
                {devices.map((device) => (
                  <div key={device.id} className="card" style={{ padding: 14 }}>
                    <div className="between">
                      <div>
                        <p style={{ fontWeight: 600 }}>{device.label}</p>
                        <p className="muted small">
                          {[device.brand, device.model, device.os_version].filter(Boolean).join(' · ') || device.category}
                        </p>
                      </div>
                      <Badge tone={device.status === 'lost' ? 'danger' : 'green'}>{device.status}</Badge>
                    </div>
                    <p className="hint" style={{ marginTop: 8 }}>
                      {device.last_seen_at
                        ? `Last check-in ${new Date(device.last_seen_at).toLocaleString('en-GB')} · ${device.last_lat?.toFixed(4)}, ${device.last_lng?.toFixed(4)}`
                        : 'No check-in recorded'}
                    </p>
                    <div className="row" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => checkIn(device)}
                        disabled={!device.tracking_consent}
                      >
                        <MapPin size={14} /> Check in
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setStatus(device, device.status === 'lost' ? 'active' : 'lost')}
                      >
                        {device.status === 'lost' ? 'Mark found' : 'Mark lost'}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(device)} aria-label="Remove device">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Lost device guidance">
            <div className="stack">
              <p className="muted small">• Android: google.com/android/find — locate, lock or erase your own device.</p>
              <p className="muted small">• iPhone: iCloud Find My — play a sound, mark lost or erase.</p>
              <p className="muted small">• Report the IMEI to your carrier so the handset can be blocked.</p>
              <p className="muted small">• Change your Google or Apple password from a device you still control.</p>
            </div>
          </Card>
        </div>

        <Card title="Add a device" icon={Plus}>
          <form className="stack" onSubmit={add}>
            <Field label="Device name">
              <input
                className="input"
                value={form.label}
                onChange={(event) => setForm({ ...form, label: event.target.value })}
                placeholder="My Galaxy A15"
                required
              />
            </Field>
            <Field label="Category">
              <select className="select" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </Field>
            <div className="grid grid-2">
              <Field label="Brand">
                <input className="input" value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })} placeholder="Samsung" />
              </Field>
              <Field label="Model">
                <input className="input" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} placeholder="Galaxy A15" />
              </Field>
            </div>
            <Field label="OS version">
              <input className="input" value={form.os_version} onChange={(event) => setForm({ ...form, os_version: event.target.value })} placeholder="Android 14" />
            </Field>
            <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.tracking_consent}
                onChange={(event) => setForm({ ...form, tracking_consent: event.target.checked })}
              />
              <span className="small muted">I own this device and consent to location check-ins I start myself.</span>
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Plus size={15} />}
              {busy ? 'Saving...' : 'Register device'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
