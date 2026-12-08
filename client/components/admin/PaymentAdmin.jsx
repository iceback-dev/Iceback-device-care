import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Card, StatusBadge } from '../ui';

export default function PaymentAdmin({ onChanged }) {
  const [payments, setPayments] = useState([]);
  const [issued, setIssued] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api('/admin/payments')
      .then((data) => setPayments(data.payments))
      .catch(() => setPayments([]));

  useEffect(() => {
    load();
  }, []);

  const verify = async (payment, approve) => {
    setError('');
    setIssued('');
    try {
      const data = await api(`/admin/payments/${payment.id}/verify`, { method: 'POST', body: { approve } });
      if (data.key) setIssued(data.key);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Card title="Payments">
      {error ? <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div> : null}
      {issued ? <div className="alert alert-ok" style={{ marginBottom: 12 }}>Key issued: {issued}</div> : null}

      {payments.length === 0 ? (
        <p className="muted small">No payments submitted yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{payment.user_name || 'Customer'}</td>
                  <td>{payment.plan}</td>
                  <td>${(payment.amount_cents / 100).toFixed(2)}</td>
                  <td className="muted">{payment.method}</td>
                  <td className="muted small">{payment.reference || '—'}</td>
                  <td>
                    <StatusBadge status={payment.status} />
                  </td>
                  <td>
                    {payment.status === 'pending' ? (
                      <div className="row">
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => verify(payment, true)}>
                          Verify
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => verify(payment, false)}>
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="hint">—</span>
                    )}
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
