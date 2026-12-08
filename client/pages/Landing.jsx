import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Check,
  Cpu,
  KeyRound,
  Laptop,
  MapPin,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Wrench,
  Zap,
} from 'lucide-react';
import { usePageTitle } from '../lib/auth';

const SERVICES = [
  {
    icon: Bot,
    title: 'AutoFix AI',
    text: 'Describe the fault, answer a few diagnostic questions, and get a ranked cause list with a repair plan and a fix bundle.',
    to: '/autofix',
  },
  {
    icon: Smartphone,
    title: 'Android centre',
    text: 'Samsung, Tecno, Infinix, Xiaomi, Redmi, Oppo, Vivo, Pixel and more — audio, battery, storage, boot and update faults.',
    to: '/centre/android',
  },
  {
    icon: Laptop,
    title: 'Laptop & MacBook',
    text: 'Windows and macOS diagnostics: slow startup, drive health, drivers, fans, battery reports and update failures.',
    to: '/centre/windows',
  },
  {
    icon: RefreshCw,
    title: 'Flash & recovery',
    text: 'Recover from a failed flash or a corrupt update with official firmware paths and a guided recovery plan.',
    to: '/flash',
  },
  {
    icon: ScanLine,
    title: 'IMEI checker',
    text: 'Validate an IMEI, split the TAC and serial, and see exactly which checks need an authorised provider.',
    to: '/imei',
  },
  {
    icon: MapPin,
    title: 'Device security',
    text: 'Register your own devices, record consent, and check in a location only when you choose to share it.',
    to: '/tracker',
  },
  {
    icon: Wrench,
    title: 'Repair marketplace',
    text: 'Request a quote, pick a verified technician, follow progress and confirm the repair when it is done.',
    to: '/marketplace',
  },
  {
    icon: KeyRound,
    title: 'License manager',
    text: 'One key, no passwords. Activate a plan, see your devices and renew without an email account.',
    to: '/license',
  },
];

const STEPS = [
  {
    title: 'Enter your license key',
    text: 'No email, no password. Your key is the account.',
  },
  {
    title: 'Pick the device and the fault',
    text: 'Model, operating system and what the device is actually doing.',
  },
  {
    title: 'Answer the diagnostic questions',
    text: 'Each answer re-weights the likely causes instead of guessing.',
  },
  {
    title: 'Run the fix bundle',
    text: 'Download a script and report you run on your own device, then re-test.',
  },
];

export default function Landing() {
  usePageTitle('Every device. Every problem. One place.');

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <span className="badge">Market Day Edition · 10.01.2027</span>
            <h1 style={{ marginTop: 18 }}>
              Every device.
              <br />
              Every problem.
              <br />
              <em>One place.</em>
            </h1>
            <p className="hero-sub">
              ICEBACK DEVICE CARE diagnoses Android, iPhone, Windows and MacBook faults, builds a repair plan and
              packages the exact commands you run yourself. No guessing, no fake results, no password harvesting.
            </p>
            <div className="hero-actions">
              <Link to="/activate" className="btn btn-primary">
                Enter license key <ArrowRight size={16} />
              </Link>
              <Link to="/autofix" className="btn btn-ghost">
                Start AutoFix
              </Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <b>19</b>
                <span>Diagnostic trees</span>
              </div>
              <div className="hero-stat">
                <b>4</b>
                <span>Device platforms</span>
              </div>
              <div className="hero-stat">
                <b>0</b>
                <span>Passwords collected</span>
              </div>
            </div>
          </div>

          <div className="hero-panel">
            <p className="eyebrow">Diagnostic engine</p>
            <div className="hero-panel-row">
              <Check size={15} color="var(--green)" /> Device identified from brand and model
            </div>
            <div className="hero-panel-row">
              <Check size={15} color="var(--green)" /> Causes ranked by likelihood and your answers
            </div>
            <div className="hero-panel-row">
              <Check size={15} color="var(--green)" /> Real ADB, PowerShell and shell commands
            </div>
            <div className="hero-panel-row">
              <Check size={15} color="var(--green)" /> Downloadable fix bundle + PDF-style report
            </div>
            <div className="hero-panel-row">
              <Check size={15} color="var(--green)" /> Escalation to a verified technician
            </div>
            <div className="alert alert-warn" style={{ marginTop: 14 }}>
              <strong>Honest by design.</strong> No tool can read a phone's Gmail or Apple passwords, and ICEBACK never
              claims to. Account recovery means the official reset flow, every time.
            </div>
          </div>
        </div>
      </section>

      <section className="container page">
        <div className="page-head">
          <div>
            <p className="eyebrow">Services</p>
            <h2 className="page-title">One platform for the whole workshop</h2>
            <p className="page-sub">
              Every service below runs on the same diagnostic engine and the same license key.
            </p>
          </div>
        </div>

        <div className="grid grid-4">
          {SERVICES.map((service) => (
            <Link key={service.title} to={service.to} className="card card-hover card-link">
              <div className="card-head">
                <p className="card-title">{service.title}</p>
                <span className="card-icon">
                  <service.icon size={18} />
                </span>
              </div>
              <p className="muted small">{service.text}</p>
              <span className="row small" style={{ color: 'var(--green)', marginTop: 14, fontSize: 12 }}>
                Open <ArrowRight size={14} />
              </span>
            </Link>
          ))}
        </div>

        <div className="section">
          <p className="eyebrow">How it works</p>
          <h2 className="page-title">Diagnose in a four steps</h2>
          <div className="grid grid-4" style={{ marginTop: 20 }}>
            {STEPS.map((step, index) => (
              <div className="card" key={step.title}>
                <span className="badge">{`0${index + 1}`}</span>
                <p className="card-title" style={{ marginTop: 10 }}>
                  {step.title}
                </p>
                <p className="small muted" style={{ marginTop: 6 }}>
                  {step.text}
                </p>
              </div>
            ))}
        </div>

        <div className="section split">
          <div className="card">
            <p className="eyebrow">How it works</p>
            <h2 className="section-title" style={{ marginTop: 8 }}>
              Diagnosis first, repair second
            </h2>
            <div className="stack" style={{ marginTop: 6 }}>
              {STEPS.map((step, index) => (
                <div className="step" key={step.title}>
                  <span className="step-num">{index + 1}</span>
                  <div>
                    <p style={{ fontWeight: 600 }}>{step.title}</p>
                    <p className="muted small">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <p className="eyebrow">Plans</p>
            <h2 className="section-title" style={{ marginTop: 8 }}>
              Pay once, or keep the workshop running
            </h2>
            <div className="stack">
              <div className="between">
                <div>
                  <p style={{ fontWeight: 600 }}>Trial</p>
                  <p className="muted small">3 days · 1 device</p>
                </div>
                <span className="badge">Free</span>
              </div>
              <div className="between">
                <div>
                  <p style={{ fontWeight: 600 }}>Pro Monthly</p>
                  <p className="muted small">30 days · 3 devices</p>
                </div>
                <span className="badge">$19</span>
              </div>
              <div className="between">
                <div>
                  <p style={{ fontWeight: 600 }}>Pro Yearly</p>
                  <p className="muted small">365 days · 5 devices</p>
                </div>
                <span className="badge">$149</span>
              </div>
              <div className="between">
                <div>
                  <p style={{ fontWeight: 600 }}>Workshop One-Time</p>
                  <p className="muted small">10 years · 10 devices</p>
                </div>
                <span className="badge">$149</span>
              </div>
            </div>
            <Link to="/activate" className="btn btn-primary btn-block" style={{ marginTop: 16 }}>
              Activate a license <KeyRound size={15} />
            </Link>
            <p className="hint" style={{ marginTop: 10 }}>
              EcoCash and OneMoney requests are verified by the workshop before a key is issued.
            </p>
          </div>
        </div>

        <div className="section grid grid-3">
          <div className="card">
            <Zap size={20} color="var(--green)" />
            <p className="card-title" style={{ marginTop: 10 }}>
              Fast by design
            </p>
            <p className="muted small">Diagnosis runs locally in milliseconds — no queue, no waiting on a third party.</p>
          </div>
          <div className="card">
            <ScanLine size={20} color="var(--green)" />
            <p className="card-title" style={{ marginTop: 10 }}>
              Real commands only
            </p>
            <p className="muted small">
              Every bundle contains commands that actually exist for that platform, plus what to expect.
            </p>
          </div>
          <div className="card">
            <ShieldCheck size={20} color="var(--green)" />
            <p className="card-title" style={{ marginTop: 10 }}>
              Ownership respected
            </p>
            <p className="muted small">
              No FRP bypass, no lock cracking, no credential extraction. Official recovery paths only.
            </p>
          </div>
          <div className="card">
            <Cpu size={20} color="var(--green)" />
            <p className="card-title" style={{ marginTop: 10 }}>
              Works offline
            </p>
            <p className="muted small">The bundle is a file you keep. Run it again on the bench whenever you need it.</p>
          </div>
        </div>
      </section>
    </>
  );
}
