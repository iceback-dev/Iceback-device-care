import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../ui';

export default function TechnicianAdmin({ onChanged }) {
  const [technicians, setTechnicians] = useState([]);
  const [error, setError] = useState('');

  const load = () =>
    api('/admin/technicians')
      .then((data) => setTechnicians(data.technicians))
      .catch(() => setTechnicians([]));

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (technician, status) => {
    setError('');
    try {
      await api(`/admin/technicians/${technician.id}/status`, { method: 'POST', body: { status } });
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Card title="Technician applications" icon={UserCheck}>
      {error ? <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div> : null}
      {technicians.length === 0 ? (
        <p className="muted small">No applications yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>City</th>
                <th>Skills</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {technicians.map((technician) => (
                <tr key={technician.id}>
                  <td>{technician.name}</td>
                  <td className="muted">{technician.city || '—'}</td>
                  <td className="muted small">{technician.skills}</td>
                  <td>
                    <StatusBadge status={technician.status} />
                  </td>
                  <td>
                    <div className="row">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(technician, 'approved')}>
                        Approve
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus(technician, 'rejected')}>
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
