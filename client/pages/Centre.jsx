import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, Bot, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Loading } from '../components/ui';
import UpdatePlanner from '../components/UpdatePlanner';

const META = {
  android: {
    title: 'Android centre',
    eyebrow: 'Android',
    text: 'Samsung, Tecno, Infinix, Xiaomi, Redmi, Oppo, Vivo, Motorola, Pixel and more. Audio, battery, charging, storage, boot and update faults.',
    notes: [
      'ADB commands require USB debugging, which you enable yourself in Developer options.',
      'Firmware reinstall is only supported through the manufacturer official tool and the exact model build.',
      'IMEI numbers never reveal Google passwords — account access always goes through Google recovery.',
    ],
  },
  iphone: {
    title: 'iPhone centre',
    eyebrow: 'iPhone',
    text: 'iOS identification, battery health, storage, network and app faults, plus official recovery and update guidance.',
    notes: [
      'iOS does not allow remote shell access, so bundles contain on-device steps and official Apple links.',
      'Battery health below 80% maximum capacity means a battery service.',
      'Apple ID access is only through Apple official recovery — nobody can read an existing password.',
    ],
  },
  windows: {
    title: 'Laptop centre',
    eyebrow: 'Windows',
    text: 'HP, Dell, Lenovo, Acer, Asus, Toshiba and MSI. Startup, drivers, drive health, fans, battery reports and network.',
    notes: [
      'Read the drive health before anything else: a failing SSD looks exactly like a slow laptop.',
      'Windows Update handles signed drivers; use the manufacturer tool for BIOS updates.',
      'Battery reports are generated locally and saved to your Desktop, never uploaded.',
    ],
  },
  macbook: {
    title: 'MacBook centre',
    eyebrow: 'macOS',
    text: 'macOS diagnostics, storage, battery cycle count, thermal issues, software updates and official Apple service routing.',
    notes: [
      'macOS updates are signed by Apple only. Never install a third-party installer.',
      'Battery cycle count above 1000 or service status other than Normal means a battery service.',
      'Apple silicon and Intel Macs take different recovery steps — the bundle picks the right ones.',
    ],
  },
};

export default function Centre() {
  const { category } = useParams();
  const meta = META[category];
  const [problems, setProblems] = useState(null);
  usePageTitle(meta ? meta.title : 'Device centre');

  useEffect(() => {
    if (!meta) return;
    setProblems(null);
    api(`/problems?category=${category}`)
      .then((data) => setProblems(data.problems))
      .catch(() => setProblems([]));
  }, [category, meta]);

  if (!meta) return <Navigate to="/centre/android" replace />;

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{meta.eyebrow} centre</p>
          <h1 className="page-title">{meta.title}</h1>
          <p className="page-sub">{meta.text}</p>
        </div>
        <Link to={`/autofix?category=${category}`} className="btn btn-primary btn-sm">
          Start AutoFix <ArrowRight size={14} />
        </Link>
      </div>

      <div className="split">
        <div className="stack">
          <Card title="Common problems" icon={Smartphone}>
            {problems === null ? (
              <Loading label="Loading problems" />
            ) : (
              <div className="stack">
                {problems.map((problem) => (
                  <Link
                    key={problem.id}
                    to={`/autofix?category=${category}&problem=${problem.id}`}
                    className="between"
                    style={{ padding: '9px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                  >
                    <span className="small">{problem.title}</span>
                    <Badge
                      tone={problem.risk === 'high' ? 'danger' : problem.risk === 'medium' ? 'warn' : 'green'}
                    >
                      {problem.risk}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <UpdatePlanner category={category} />
        </div>

        <Card title="Platform notes" icon={Bot}>
          <div className="stack">
            {meta.notes.map((note) => (
              <p key={note} className="muted small">
                • {note}
              </p>
            ))}
          </div>
          <Link to={`/autofix?category=${category}`} className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}>
            <Bot size={15} /> Open AutoFix
          </Link>
        </Card>
      </div>
    </div>
  );
}
