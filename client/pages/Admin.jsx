import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Card, Loading, Stat } from '../components/ui';
import LicenseAdmin from '../components/admin/LicenseAdmin';
import PaymentAdmin from '../components/admin/PaymentAdmin';
import TechnicianAdmin from '../components/admin/TechnicianAdmin';
import TransferAdmin from '../components/admin/TransferAdmin';

export default function Admin() {
  usePageTitle('Workshop admin');
  const [stats, setStats] = useState(null);
  const [audit, setAudit] = useState([]);

  const load = () => {
    api('/admin/stats').then(setStats).catch(() => setStats(null));
    api('/admin/audit')
      .then((data) => setAudit(data.logs))
      .catch(() => setAudit([]));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Workshop admin</p>
          <h1 className="page-title">Platform control</h1>
          <p className="page-sub">
            Keys, payments, technicians and the audit trail. Every action here is recorded against your admin key.
          </p>
        </div>
      </div>

      {stats ? (
        <div className="grid grid-4">
          <Stat label="Customers" value={stats.customers} />
          <Stat label="Active licenses" value={stats.active_licenses} hint={`${stats.licenses} issued`} />
          <Stat label="Diagnostics" value={stats.diagnostics} />
          <Stat label="Open repairs" value={stats.open_repairs} hint={`${stats.repairs} total`} />
          <Stat label="Revenue verified" value={`$${(stats.revenue_cents / 100).toFixed(2)}`} />
          <Stat label="Technicians" value={stats.technicians} hint={`${stats.pending_technicians} pending`} />
          <Stat label="Open tickets" value={stats.open_tickets} />
          <Stat label="System" value="Online" hint="SQLite + Express" />
        </div>
      ) : (
        <Loading label="Loading platform stats" />
      )}

      <div className="section stack">
        <LicenseAdmin onChanged={load} />
        <PaymentAdmin onChanged={load} />
        <TechnicianAdmin onChanged={load} />
        <TransferAdmin onChanged={load} />
      </div>

      <div className="section">
        <Card title="Audit log">
          {audit.length === 0 ? (
            <p className="muted small">No activity recorded yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Detail</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {audit.slice(0, 25).map((entry) => (
                    <tr key={entry.id}>
                      <td className="mono small">{entry.action}</td>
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
