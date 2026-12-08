import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bot, ListChecks, Play } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Card, Field, Loading } from '../components/ui';
import DiagnosticResult from '../components/DiagnosticResult';

const CATEGORY_LABELS = {
  android: 'Android',
  iphone: 'iPhone',
  windows: 'Windows laptop',
  macbook: 'MacBook',
};

export default function AutoFix() {
  usePageTitle('AutoFix AI');
  const [params] = useSearchParams();

  const [catalog, setCatalog] = useState(null);
  const [problems, setProblems] = useState([]);
  const [category, setCategory] = useState(params.get('category') || 'android');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [osVersion, setOsVersion] = useState('');
  const [problemId, setProblemId] = useState(params.get('problem') || '');
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [checklist, setChecklist] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/catalog').then(setCatalog).catch(() => setError('Could not load the device catalogue.'));
  }, []);

  useEffect(() => {
    setChecklist(null);
    setResult(null);
    setProblemId(params.get('problem') || '');
    setAnswers({});
    api(`/problems?category=${category}`)
      .then((data) => setProblems(data.problems))
      .catch(() => setProblems([]));
  }, [category]);

  const brands = catalog?.brands?.[category] || [];
  const models = brand ? catalog?.models?.[brand] || [] : [];
  const selected = useMemo(() => problems.find((item) => item.id === problemId), [problems, problemId]);

  const diagnose = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    setResult(null);
    try {
      const data = await api('/autofix/diagnose', {
        method: 'POST',
        body: {
          category,
          brand,
          model,
          osVersion,
          problemId: problemId || undefined,
          text: problemId ? '' : text,
          answers,
        },
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runCheck = async () => {
    setError('');
    try {
      const data = await api(`/autofix/check?category=${category}`);
      setChecklist(data);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">AutoFix AI</p>
          <h1 className="page-title">Diagnose it properly</h1>
          <p className="page-sub">
            Pick the device, choose the problem (or describe it in your own words), answer the diagnostic questions and
            get a ranked cause list with a repair plan you can run.
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={runCheck}>
          <ListChecks size={15} /> Guided full check
        </button>
      </div>

      <div className="split">
        <Card title="Device & problem" icon={Bot}>
          <form onSubmit={diagnose} className="stack">
            <div className="tabs">
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`tab ${category === value ? 'active' : ''}`}
                  onClick={() => setCategory(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-2">
              <Field label="Brand">
                <select className="select" value={brand} onChange={(event) => { setBrand(event.target.value); setModel(''); }}>
                  <option value="">Select brand</option>
                  {brands.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </Field>
              <Field label="Model">
                <select className="select" value={model} onChange={(event) => setModel(event.target.value)} disabled={!models.length}>
                  <option value="">{models.length ? 'Select model' : 'Pick a brand first'}</option>
                  {models.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="OS version" hint="Example: Android 13, iOS 17.4, Windows 11 23H2, macOS 14.5">
              <input className="input" value={osVersion} onChange={(event) => setOsVersion(event.target.value)} placeholder="Android 14" />
            </Field>

            <Field label="Problem">
              <select className="select" value={problemId} onChange={(event) => { setProblemId(event.target.value); setAnswers({}); }}>
                <option value="">Describe it myself</option>
                {problems.map((problem) => (
                  <option key={problem.id} value={problem.id}>
                    {problem.title}
                  </option>
                ))}
              </select>
            </Field>

            {!problemId ? (
              <Field label="What is happening?" hint="Example: no sound from the speaker after an update.">
                <textarea
                  className="textarea"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Describe the fault in your own words"
                />
              </Field>
            ) : null}

            {selected?.questions?.map((question) => (
              <div key={question.id} className="field">
                <span className="label">{question.question}</span>
                <div className="row">
                  {question.options.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`tab ${answers[question.id] === option.value ? 'active' : ''}`}
                      onClick={() => setAnswers({ ...answers, [question.id]: option.value })}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {error ? <div className="alert alert-error">{error}</div> : null}

            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Play size={15} />}
              {busy ? 'Diagnosing...' : 'Run diagnosis'}
            </button>
          </form>
        </Card>

        <div className="stack">
          {result ? <DiagnosticResult diagnosis={result} /> : null}

          {!result && checklist ? (
            <Card title="Guided full check">
              <p className="muted small" style={{ marginBottom: 10 }}>
                Run these checks on the device, then open the matching problem to generate a fix bundle.
              </p>
              <div className="stack">
                {checklist.items.map((item) => (
                  <div className="between" key={item.id}>
                    <div>
                      <p className="small" style={{ fontWeight: 600 }}>{item.title}</p>
                      <p className="muted small">{item.test}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setProblemId(item.id)}
                    >
                      Diagnose
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {!result && !checklist ? (
            <Card title="How this works">
              <div className="stack">
                <p className="muted small">
                  AutoFix is a real rule engine: it scores the known causes for your device and problem, then re-weights
                  them with your answers.
                </p>
                <p className="muted small">
                  The bundle contains a report, the exact commands for your platform and a collector script that reads
                  device state without changing anything.
                </p>
                <p className="muted small">
                  ICEBACK never reads passwords, PINs or account credentials, and never claims a repair it cannot verify.
                </p>
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
