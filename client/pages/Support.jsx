import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Card, Loading, StatusBadge } from '../components/ui';

export default function Support() {
  usePageTitle('Support');
  const [tickets, setTickets] = useState(null);
  const [thread, setThread] = useState(null);
  const [form, setForm] = useState({ subject: '', message: '' });
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api('/tickets')
      .then((data) => setTickets(data.tickets))
      .catch(() => setTickets([]));

  useEffect(() => {
    load();
  }, []);

  const openThread = async (ticket) => {
    setError('');
    try {
      const data = await api(`/tickets/${ticket.id}`);
      setThread(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/tickets', { method: 'POST', body: form });
      setForm({ subject: '', message: '' });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!thread || !reply.trim()) return;
    setBusy(true);
    setError('');
    try {
      await api(`/tickets/${thread.ticket.id}/messages`, { method: 'POST', body: { body: reply } });
      setReply('');
      await openThread(thread.ticket);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Support</p>
          <h1 className="page-title">Talk to the workshop</h1>
          <p className="page-sub">
            Tickets are answered in order. Include the device model and what you already tried.
          </p>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="split">
        <div className="stack">
          <Card title="My tickets">
            {tickets === null ? (
              <Loading label="Loading tickets" />
            ) : tickets.length === 0 ? (
              <p className="muted small">No tickets yet.</p>
            ) : (
              <div className="stack">
                {tickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    className="between"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      borderBottom: '1px solid rgba(255,255,255,0.06)',
                      padding: '10px 0',
                      color: 'inherit',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onClick={() => openThread(ticket)}
                  >
                    <span className="small">{ticket.subject}</span>
                    <StatusBadge status={ticket.status} />
                  </button>
                ))}
              </div>
            )}
          </Card>

          {thread ? (
            <Card title={thread.ticket.subject}>
              <div className="stack">
                {thread.messages.map((item) => (
                  <div key={item.id} className="card" style={{ padding: 12 }}>
                    <div className="between">
                      <span className="small" style={{ fontWeight: 600 }}>{item.author}</span>
                      <span className="hint">{new Date(item.created_at).toLocaleString('en-GB')}</span>
                    </div>
                    <p className="small" style={{ marginTop: 6 }}>{item.body}</p>
                  </div>
                ))}
              </div>
              <form className="stack" style={{ marginTop: 12 }} onSubmit={sendReply}>
                <textarea
                  className="textarea"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Add to this ticket"
                />
                <button className="btn btn-ghost" type="submit" disabled={busy}>
                  Reply
                </button>
              </form>
            </Card>
          ) : null}
        </div>

        <Card title="Open a ticket">
          <form className="stack" onSubmit={create}>
            <label className="field">
              <span className="label">Subject</span>
              <input
                className="input"
                value={form.subject}
                onChange={(event) => setForm({ ...form, subject: event.target.value })}
                placeholder="Galaxy A15 has no sound"
                required
              />
            </label>
            <label className="field">
              <span className="label">Message</span>
              <textarea
                className="textarea"
                value={form.message}
                onChange={(event) => setForm({ ...form, message: event.target.value })}
                placeholder="What happened, and what you already tried."
                required
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : null}
              {busy ? 'Sending...' : 'Open ticket'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
