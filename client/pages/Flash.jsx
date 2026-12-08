import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageTitle } from '../lib/auth';
import { Card } from '../components/ui';

const TABS = {
  flash: {
    title: 'Flash recovery',
    category: 'android',
    problem: 'bootloop',
    steps: [
      'Identify the exact model and build number (Settings > About phone).',
      'Free at least 8 GB and keep the device on charge above 50%.',
      'Install the manufacturer official tool: Smart Switch, Mi Flash, HiSuite or the Pixel factory image page.',
      'Flash the matching official build, then boot and re-check the version.',
    ],
    note: 'ICEBACK never hosts firmware. The bundle links to the official download and the commands for your model.',
  },
  google: {
    title: 'Google account recovery',
    category: 'android',
    problem: 'google_account',
    steps: [
      'Open accounts.google.com/signin/recovery on a device you have used before.',
      'Answer from a familiar network — Google scores the device and the location.',
      'Approve the sign-in prompt from a device that is still signed in.',
      'Once inside, immediately update the recovery phone and backup email.',
    ],
    note: 'No tool can reveal an existing Google password. Recovery means resetting it through Google with your ownership proof.',
  },
  frp: {
    title: 'FRP ownership verification',
    category: 'android',
    problem: 'frp_locked',
    steps: [
      'Sign in with the exact Google account used before the reset.',
      'If you no longer control it, run Google recovery for that account.',
      'Second-hand device: the seller must remove it from their Google account remotely.',
      'With proof of purchase, the manufacturer can guide official verification.',
    ],
    note: 'Factory Reset Protection cannot and will not be bypassed here. That protection is what keeps a stolen phone useless.',
  },
  lock: {
    title: 'Screen lock recovery',
    category: 'android',
    problem: 'screen_lock',
    steps: [
      'Android: try Find My Device — a supported device can be unlocked or erased remotely while online.',
      'iPhone: iCloud or a trusted computer restore erases the device unless you have a backup.',
      'Expect data loss on a factory reset, then restore from your cloud backup.',
      'Set a new PIN and enable a backup method immediately after recovery.',
    ],
    note: 'Pattern, PIN and password recovery means resetting the lock, never reading it. ICEBACK does not extract credentials.',
  },
};

export default function Flash() {
  usePageTitle('Flash & Recovery Pro');
  const [tab, setTab] = useState('flash');
  const active = TABS[tab];

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Flash &amp; recovery pro</p>
          <h1 className="page-title">Recovery, done properly</h1>
          <p className="page-sub">
            For legitimate owners recovering from a failed flash, a corrupted system, a forgotten lock or an account
            verification screen.
          </p>
        </div>
      </div>

      <div className="tabs">
        {Object.entries(TABS).map(([key, item]) => (
          <button key={key} type="button" className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
            {item.title}
          </button>
        ))}
      </div>

      <div className="split">
        <Card title={active.title}>
          <div className="stack">
            {active.steps.map((step, index) => (
              <div className="step" key={step}>
                <span className="step-num">{index + 1}</span>
                <p className="small">{step}</p>
              </div>
            ))}
          </div>
          <div className="alert alert-warn" style={{ marginTop: 14 }}>
            {active.note}
          </div>
          <Link
            to={`/autofix?category=${active.category}&problem=${active.problem}`}
            className="btn btn-primary btn-sm"
            style={{ marginTop: 14 }}
          >
            Open the guided diagnosis <ArrowRight size={14} />
          </Link>
        </Card>

        <Card title="What ICEBACK will never do">
          <div className="stack">
            <p className="muted small">• Read or display Gmail, Apple or screen-lock passwords.</p>
            <p className="muted small">• Bypass Factory Reset Protection or ownership verification.</p>
            <p className="muted small">• Clone, alter or rewrite an IMEI.</p>
            <p className="muted small">• Track a device without the owner's recorded consent.</p>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            Those requests are refused by design — they are the same tools used to steal devices and accounts.
          </p>
        </Card>
      </div>
    </div>
  );
}
