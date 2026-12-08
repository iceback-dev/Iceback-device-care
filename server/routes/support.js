import { Router } from 'express';
import { all, get, run, id, now, notify, audit } from '../db.js';
import { requireUser } from '../auth.js';

export default function supportRoutes() {
  const router = Router();

  router.get('/notifications', requireUser, (req, res) => {
    const rows = all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40',
      req.ctx.user.id
    );
    res.json({ notifications: rows.map((row) => ({ ...row, read: Boolean(row.read) })) });
  });

  router.post('/notifications/read', requireUser, (req, res) => {
    run('UPDATE notifications SET read = 1 WHERE user_id = ?', req.ctx.user.id);
    res.json({ ok: true });
  });

  router.get('/tickets', requireUser, (req, res) => {
    const rows =
      req.ctx.user.role === 'admin'
        ? all('SELECT * FROM tickets ORDER BY created_at DESC LIMIT 100')
        : all('SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC', req.ctx.user.id);
    res.json({ tickets: rows });
  });

  router.post('/tickets', requireUser, (req, res) => {
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();
    if (!subject || !message) {
      return res.status(400).json({ error: 'Add a subject and a message.' });
    }
    const ticketId = id();
    run(
      'INSERT INTO tickets (id, user_id, subject, status, created_at, updated_at) VALUES (?,?,?,?,?,?)',
      ticketId,
      req.ctx.user.id,
      subject.slice(0, 140),
      'open',
      now(),
      now()
    );
    run(
      'INSERT INTO ticket_messages (id, ticket_id, author, role, body, created_at) VALUES (?,?,?,?,?,?)',
      id(),
      ticketId,
      req.ctx.user.name,
      'customer',
      String(req.body?.message || '').slice(0, 4000),
      now()
    );
    const admins = all("SELECT id FROM users WHERE role = 'admin'");
    for (const admin of admins) {
      notify(admin.id, 'New support ticket', `${req.ctx.user.name}: ${String(req.body?.subject || '').slice(0, 120)}`);
    }
    audit(req.ctx.user.id, 'ticket.create', { ticketId: id });
    res.status(201).json({ ticket: get('SELECT * FROM tickets ORDER BY created_at DESC LIMIT 1') });
  });

  router.get('/tickets/:id', requireUser, (req, res) => {
    const ticket = get('SELECT * FROM tickets WHERE id = ?', req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    if (ticket.user_id !== req.ctx.user.id && req.ctx.user.role !== 'admin') {
      return res.status(403).json({ error: 'This ticket belongs to another account.' });
    }
    const messages = all('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC', ticket.id);
    return res.json({ ticket, messages });
  });

  router.post('/tickets/:id/messages', requireUser, (req, res) => {
    const ticket = get('SELECT * FROM tickets WHERE id = ?', req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    const isAdmin = req.ctx.user.role === 'admin';
    if (ticket.user_id !== req.ctx.user.id && !isAdmin) {
      return res.status(403).json({ error: 'This ticket belongs to another account.' });
    }
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Write a message first.' });

    run(
      'INSERT INTO ticket_messages (id, ticket_id, author, role, body, created_at) VALUES (?,?,?,?,?,?)',
      id(),
      ticket.id,
      req.ctx.user.name,
      isAdmin ? 'admin' : 'customer',
      body.slice(0, 4000),
      now()
    );
    run("UPDATE tickets SET updated_at = ?, status = ? WHERE id = ?", now(), isAdmin ? 'answered' : 'open', ticket.id);
    if (isAdmin) notify(ticket.user_id, 'Support replied to your ticket', body.slice(0, 120));
    audit(req.ctx.user.id, 'ticket.message', { ticketId: ticket.id });
    return res.json({ ok: true });
  });

  return router;
}

