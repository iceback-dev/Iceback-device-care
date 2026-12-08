import { useEffect, useRef, useState } from 'react';
import { Download, Eye, FileUp, FolderPlus, Link2, Pencil, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { api, downloadFile } from '../lib/api';
import { usePageTitle } from '../lib/auth';
import { Badge, Card, Empty, Field, Loading, Stat, StatusBadge } from '../components/ui';

const fmtBytes = (bytes) => {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
};

export default function Files() {
  usePageTitle('My files');
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [folderId, setFolderId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [history, setHistory] = useState([]);
  const [folderName, setFolderName] = useState('');
  const fileInput = useRef(null);

  const load = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (folderId) params.set('folder_id', folderId);
    const res = await api(`/files?${params.toString()}`);
    setData(res);
    api('/files/history').then((h) => setHistory(h.history)).catch(() => setHistory([]));
  };

  useEffect(() => {
    load().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folderId]);

  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Could not read the file.'));
        reader.readAsDataURL(file);
      });
      const res = await api('/files/upload', {
        method: 'POST',
        body: { name: file.name, data_base64: base64, folder_id: folderId || null },
      });
      setNotice(`${file.name} uploaded. Scan: ${res.scan.verdict}. SHA-256 ${res.scan.sha256.slice(0, 16)}…`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const createFolder = async (event) => {
    event.preventDefault();
    if (!folderName.trim()) return;
    try {
      await api('/files/folders', { method: 'POST', body: { name: folderName.trim() } });
      setFolderName('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const rename = async (file) => {
    const name = window.prompt('New file name', file.name);
    if (!name || name === file.name) return;
    try {
      await api(`/files/${file.id}`, { method: 'PATCH', body: { name } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (file) => {
    if (!window.confirm(`Delete ${file.name}? This cannot be undone.`)) return;
    try {
      await api(`/files/${file.id}`, { method: 'DELETE' });
      if (preview?.file?.id === file.id) setPreview(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const download = async (file) => {
    try {
      await downloadFile(`/files/${file.id}/download`, { method: 'GET', filename: file.name });
    } catch (err) {
      setError(err.message);
    }
  };

  const makeLink = async (file) => {
    try {
      const res = await api(`/files/${file.id}/link`, { method: 'POST' });
      setNotice(`Temporary link (expires ${new Date(res.expires_at).toLocaleTimeString('en-GB')}): ${window.location.origin}${res.url}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const openPreview = async (file) => {
    try {
      const res = await api(`/files/${file.id}`);
      setPreview(res);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!data) {
    return (
      <div className="container page">
        <Loading label="Loading your files" />
      </div>
    );
  }

  const usedPercent = Math.min(100, Math.round((data.usage.used_bytes / (data.usage.limit_bytes || 1)) * 100));

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <p className="eyebrow">File centre</p>
          <h1 className="page-title">My files</h1>
          <p className="page-sub">
            Upload, organise and hand files to a device. Every upload is checked and hashed before it is stored.
          </p>
        </div>
        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
          <FileUp size={15} /> {busy ? 'Uploading…' : 'Upload file'}
          <input
            ref={fileInput}
            type="file"
            hidden
            onChange={(event) => upload(event.target.files?.[0])}
            accept=".pdf,.docx,.xlsx,.txt,.log,.csv,.jpg,.jpeg,.png,.zip,.json,.md5,.bin,.img,.odin,.kdz,.ofp,.tft"
          />
        </label>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div> : null}
      {notice ? <div className="alert alert-ok" style={{ marginBottom: 14 }}>{notice}</div> : null}

      <div className="grid grid-4">
        <Stat label="Files stored" value={data.usage.file_count} hint={`${fmtBytes(data.usage.used_bytes)} used`} />
        <Stat label="Storage limit" value={fmtBytes(data.usage.limit_bytes)} hint="Per account" />
        <Stat label="Max upload" value={fmtBytes(data.max_upload_bytes)} hint="Per file" />
        <Stat label="Folders" value={data.folders.length} hint="Private to your account" />
      </div>

      <div className="section split">
        <div className="stack">
          <Card title="Files" icon={FileUp}>
            <div className="row" style={{ gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              <div className="row" style={{ gap: 6, flex: 1, minWidth: 200 }}>
                <input
                  className="input"
                  placeholder="Search files"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && load()}
                />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => load()}>
                  <Search size={14} />
                </button>
              </div>
              <select className="select" value={folderId} onChange={(event) => setFolderId(event.target.value)} style={{ maxWidth: 200 }}>
                <option value="">All folders</option>
                {data.folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>

            {data.files.length === 0 ? (
              <Empty title="No files yet" text="Upload a diagnostic log, a report or a firmware package to get started." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Scan</th>
                      <th>Uploaded</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {data.files.map((file) => (
                      <tr key={file.id}>
                        <td>
                          <p style={{ fontWeight: 600 }}>{file.name}</p>
                          <p className="hint mono">{file.sha256?.slice(0, 20)}…</p>
                        </td>
                        <td className="muted small">{file.type_label}</td>
                        <td className="muted small">{fmtBytes(file.size_bytes)}</td>
                        <td>
                          <StatusBadge status={file.scan_status} />
                        </td>
                        <td className="muted small">{new Date(file.created_at).toLocaleDateString('en-GB')}</td>
                        <td>
                          <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
                            <button type="button" className="btn btn-ghost btn-sm" title="Preview" onClick={() => openPreview(file)}>
                              <Eye size={14} />
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" title="Download" onClick={() => download(file)}>
                              <Download size={14} />
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" title="Temporary link" onClick={() => makeLink(file)}>
                              <Link2 size={14} />
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" title="Rename" onClick={() => rename(file)}>
                              <Pencil size={14} />
                            </button>
                            <button type="button" className="btn btn-ghost btn-sm" title="Delete" onClick={() => remove(file)}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {preview ? (
            <Card title={preview.file.name}>
              <div className="between" style={{ marginBottom: 10 }}>
                <div className="row">
                  <Badge>{preview.file.type_label}</Badge>
                  <Badge tone={preview.file.scan_status === 'clean' ? 'green' : 'warn'}>{preview.file.scan_status}</Badge>
                  <span className="hint">{fmtBytes(preview.file.size_bytes)}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(null)}>
                  <X size={14} /> Close
                </button>
              </div>
              {preview.file.ext === 'zip' ? (
                <div className="stack">
                  <p className="label">Archive entries (not extracted)</p>
                  {(preview.archive_entries || []).map((entry) => (
                    <p key={entry.name} className="small mono">
                      {entry.name} · {entry.compressed} bytes
                    </p>
                  ))}
                </div>
              ) : preview.preview ? (
                <pre className="mono small" style={{ maxHeight: 280, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
                  {preview.preview}
                </pre>
              ) : ['jpg', 'jpeg', 'png'].includes(preview.file.ext) ? (
                <p className="muted small">
                  Image preview is available by download; images are never rendered inline from untrusted uploads.
                </p>
              ) : (
                <p className="muted small">This format has no inline preview.</p>
              )}
            </Card>
          ) : null}
        </div>

        <div className="stack">
          <Card title="Folders" icon={FolderPlus}>
            <form className="stack" onSubmit={createFolder}>
              <Field label="New folder">
                <input className="input" value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="Diagnostic logs" />
              </Field>
              <button className="btn btn-ghost btn-sm" type="submit">
                Create folder
              </button>
            </form>
            <div className="stack" style={{ marginTop: 14 }}>
              {data.folders.length === 0 ? (
                <p className="muted small">No folders yet.</p>
              ) : (
                data.folders.map((folder) => (
                  <div className="between" key={folder.id}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFolderId(folder.id)}>
                      {folder.name}
                    </button>
                    <span className="hint">{data.files.filter((f) => f.folder_id === folder.id).length}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card title="Storage usage">
            <div className="bar">
              <i style={{ width: `${usedPercent}%` }} />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              {fmtBytes(data.usage.used_bytes)} of {fmtBytes(data.usage.limit_bytes)} ({usedPercent}%)
            </p>
            <p className="hint" style={{ marginTop: 10 }}>
              Approved types: {data.allowed_types.map((type) => type.ext.toUpperCase()).join(', ')}.
            </p>
          </Card>

          <Card title="Upload &amp; download history" icon={ShieldCheck}>
            {history.length === 0 ? (
              <p className="muted small">No activity yet.</p>
            ) : (
              <div className="stack">
                {history.slice(0, 8).map((entry) => (
                  <div className="between" key={entry.id}>
                    <span className="small">
                      {entry.action} {entry.name ? `· ${entry.name}` : ''}
                    </span>
                    <span className="hint">{new Date(entry.created_at).toLocaleString('en-GB')}</span>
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
