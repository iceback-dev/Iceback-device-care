import { ShieldCheck } from 'lucide-react';

export function Card({ title, icon: Icon, children, className = '' }) {
  return (
    <div className={`card ${className}`}>
      {title || Icon ? (
        <div className="card-head">
          {title ? <p className="card-title">{title}</p> : <span />}
          {Icon ? (
            <span className="card-icon">
              <Icon size={18} strokeWidth={1.9} />
            </span>
          ) : null}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function Badge({ tone = 'green', children }) {
  return <span className={`badge ${tone !== 'green' ? `badge-${tone}` : ''}`}>{children}</span>;
}

export function RiskBadge({ risk }) {
  if (risk === 'high') return <Badge tone="danger">High risk</Badge>;
  if (risk === 'medium') return <Badge tone="warn">Medium risk</Badge>;
  return <Badge>Low risk</Badge>;
}

const STATUS_TONE = {
  active: 'green',
  confirmed: 'green',
  completed: 'green',
  verified: 'green',
  approved: 'green',
  requested: 'warn',
  pending: 'warn',
  quoted: 'warn',
  open: 'warn',
  in_progress: 'warn',
  expired: 'danger',
  revoked: 'danger',
  rejected: 'danger',
  cancelled: 'danger',
  suspended: 'danger',
};

export function StatusBadge({ status }) {
  return <Badge tone={STATUS_TONE[status] || 'green'}>{String(status || '').replace(/_/g, ' ')}</Badge>;
}

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}

export function Empty({ title, text }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '34px 20px' }}>
      <p className="card-title">{title}</p>
      {text ? (
        <p className="muted small" style={{ marginTop: 6 }}>
          {text}
        </p>
      ) : null}
    </div>
  );
}

export function Loading({ label = 'Loading' }) {
  return (
    <div className="row" style={{ padding: '22px 0' }}>
      <span className="spinner light" />
      <span className="muted small">{label}...</span>
    </div>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <div className="card">
      <p className="label">{label}</p>
      <p style={{ fontFamily: 'var(--font-head)', fontSize: '1.55rem', fontWeight: 800, marginTop: 4 }}>{value}</p>
      {hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

export function LogoMark({ size = 36 }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }}>
      <ShieldCheck size={Math.round(size * 0.55)} strokeWidth={2} />
    </span>
  );
}
