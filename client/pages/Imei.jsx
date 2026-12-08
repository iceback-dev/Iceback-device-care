import { useState } from 'react';
import { ScanLine, Search } from 'lucide-react';
import { api } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Field } from '../components/ui';

export default function Imei() {
  usePageTitle('IMEI checker');
  const [imei, setImei] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const check = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const data = await api('/imei/check', { method: 'POST', body: { imei } });
      setResult(data);
      const list = await api('/imei/history');
      setHistory(list.checks);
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
          <p className="eyebrow">IMEI device checker</p>
          <h1 className="page-title">Verify the number, not the story</h1>
          <p className="page-sub">
            Dial *#06# on the phone to read the IMEI. ICEBACK validates the structure and check digit, splits the TAC
            and serial, and tells you exactly which checks need an authorised provider.
          </p>
        </div>
      </div>

      <div className="split">
        <Card title="Check an IMEI" icon={ScanLine}>
          <form className="stack" onSubmit={check}>
            <Field label="IMEI number" hint="15 digits. Spaces and dashes are ignored.">
              <input
                className="input mono"
                value={imei}
                onChange={(event) => setImei(event.target.value)}
                placeholder="356938035643809"
                inputMode="numeric"
              />
            </Field>
            {error ? <div className="alert alert-error">{error}</div> : null}
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Search size={15} />}
              {busy ? 'Checking...' : 'Verify IMEI'}
            </button>
          </form>

          {result ? (
            <div className="stack" style={{ marginTop: 16 }}>
              <div className="row">
                <Badge tone={result.checkDigitValid ? 'green' : 'danger'}>
                  {result.checkDigitValid ? 'Valid check digit' : 'Invalid check digit'}
                </Badge>
                <Badge tone={result.formatValid ? 'green' : 'danger'}>
                  {result.length} digits
                </Badge>
              </div>

              <div className="table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td className="muted">TAC (first 8)</td>
                      <td className="mono">{result.tac || '—'}</td>
                    </tr>
                    <tr>
                      <td className="muted">Serial</td>
                      <td className="mono">{result.serial || '—'}</td>
                    </tr>
                    <tr>
                      <td className="muted">Check digit</td>
                      <td className="mono">{result.checkDigit || '—'}</td>
                    </tr>
                    <tr>
                      <td className="muted">Brand / model</td>
                      <td>{result.identity?.brand ? `${result.identity.brand} ${result.identity.model || ''}` : 'Requires authorised provider'}</td>
                    </tr>
                    <tr>
                      <td className="muted">Warranty</td>
                      <td>{result.warranty?.status}</td>
                    </tr>
                    <tr>
                      <td className="muted">Blacklist</td>
                      <td>{result.blacklist?.status}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {result.notes.map((note) => (
                <p key={note} className="muted small">• {note}</p>
              ))}
            </div>
          ) : null}
        </Card>

        <div className="stack">
          <Card title="What an IMEI can and cannot tell you">
            <div className="stack">
              <p className="muted small">• It identifies the handset: manufacturer range, serial and check digit.</p>
              <p className="muted small">• It cannot reveal an account, a Gmail address, a password or a PIN.</p>
              <p className="muted small">• Warranty and blacklist status need an authorised GSMA/CEIR provider.</p>
              <p className="muted small">• ICEBACK never alters or clones an IMEI.</p>
            </div>
          </Card>

          <Card title="Recent checks">
            {history.length === 0 ? (
              <p className="muted small">No IMEI checks yet.</p>
            ) : (
              <div className="stack">
                {history.map((row) => (
                  <div className="between" key={row.id}>
                    <span className="mono small">{row.imei}</span>
                    <Badge tone={row.valid ? 'green' : 'danger'}>{row.valid ? 'valid' : 'invalid'}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
