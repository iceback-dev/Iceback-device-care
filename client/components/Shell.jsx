import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { LogoMark } from './ui';

const NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/autofix', label: 'AutoFix' },
  { to: '/centre/android', label: 'Android' },
  { to: '/centre/iphone', label: 'iPhone' },
  { to: '/centre/windows', label: 'Laptops' },
  { to: '/flash', label: 'Flash & Recovery' },
  { to: '/imei', label: 'IMEI' },
  { to: '/tracker', label: 'Security' },
  { to: '/marketplace', label: 'Repairs' },
  { to: '/files', label: 'Files' },
  { to: '/transfers', label: 'Transfers' },
  { to: '/library', label: 'Library' },
  { to: '/emergency', label: 'Emergency' },
  { to: '/pin-recovery', label: 'PIN' },
  { to: '/license', label: 'License' },
  { to: '/support', label: 'Support' },
];

const TICKER = [
  'Every device',
  'Every problem',
  'One place',
  'AutoFix diagnostics',
  'Flash & recovery guidance',
  'IMEI verification',
  'Verified technicians',
  '10.01.2027',
];

function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {[...TICKER, ...TICKER].map((item, index) => (
          <span key={`${item}-${index}`}>{item} —</span>
        ))}
      </div>
    </div>
  );
}

export default function Shell({ children }) {
  const { user, license } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const links = user?.role === 'admin' ? [...NAV, { to: '/admin', label: 'Admin' }] : NAV;

  return (
    <div className="app">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand" aria-label="ICEBACK DEVICE CARE home">
            <LogoMark />
            <span>
              <span className="brand-name">
                ICEBACK <span>DEVICE CARE</span>
              </span>
              <span className="brand-sub">Repair · Montage · Recovery</span>
            </span>
          </Link>

          <nav className="nav" aria-label="Main">
            {links.map((item) => (
              <NavLink key={item.to} to={item.to} className={({ isActive }) => (isActive ? 'active' : '')}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="topbar-actions">
            {user ? (
              <Link to="/license" className="btn btn-ghost btn-sm">
                {license?.plan_name || 'License'}
              </Link>
            ) : (
              <Link to="/activate" className="btn btn-primary btn-sm">
                Enter license key
              </Link>
            )}
            <button
              type="button"
              className="menu-toggle"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <div className={`mobile-menu ${open ? 'open' : ''}`}>
          <div className="container">
            {links.map((item) => (
              <NavLink key={item.to} to={item.to} onClick={() => setOpen(false)}>
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      </header>

      <main key={location.pathname}>{children}</main>

      <div className="container">
        <Ticker />
      </div>

      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="row" style={{ gap: 10 }}>
                <LogoMark size={30} />
                <span className="brand-name">
                  ICEBACK <span>DEVICE CARE</span>
                </span>
              </div>
              <p className="muted small" style={{ marginTop: 12, maxWidth: '42ch' }}>
                Every device. Every problem. One place. Diagnostics, guided repair bundles and verified technicians for
                Android, iPhone, Windows and MacBook.
              </p>
            </div>
            <div>
              <h4>Services</h4>
              <Link to="/autofix">AutoFix AI</Link>
              <Link to="/centre/android">Android centre</Link>
              <Link to="/centre/windows">Laptop centre</Link>
              <Link to="/flash">Flash &amp; recovery</Link>
              <Link to="/imei">IMEI checker</Link>
              <Link to="/files">File centre</Link>
              <Link to="/library">Firmware &amp; drivers</Link>
              <Link to="/emergency">Emergency triage</Link>
            </div>
            <div>
              <h4>Account</h4>
              <Link to="/license">License manager</Link>
              <Link to="/marketplace">Repair marketplace</Link>
              <Link to="/support">Support</Link>
              <Link to="/pin-recovery">PIN recovery</Link>
              <Link to="/backup">Backup &amp; restore</Link>
              <Link to="/activate">Enter license key</Link>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} ICEBACK DEVICE CARE · Harare, Zimbabwe</span>
            <span>No passwords or account credentials are ever collected.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
