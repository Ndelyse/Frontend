import { useCallback, useEffect, useRef, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post } from '../lib/api';
import { useAuth } from '../lib/auth';
import UserAvatar from '../components/UserAvatar';

// ---------------- Users ----------------
function UsersInner() {
  const flash = useFlash();
  const me = useAuth().user;
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState({});
  const [activeOnly, setActiveOnly] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [dialogBusy, setDialogBusy] = useState(false);
  const [thread, setThread] = useState([]);
  const [message, setMessage] = useState('');
  const load = useCallback(() => get('/api/admin/users')
    .then((r) => { setRows(r.data?.users || []); setRoles({}); })
    .catch((err) => flash('error', err.message || 'Could not load users.')), [flash]);
  useEffect(() => { load(); }, [load]);

  const act = (body, okMsg) => post('/api/admin/users', body)
    .then(() => { flash('success', okMsg); load(); })
    .catch((err) => flash('error', err.message || 'User update failed.'));
  const openDialog = (user, kind) => {
    setDialog({ user, kind });
    setMessage('');
    setThread([]);
    if (kind === 'visits' || kind === 'messages') {
      setDialogLoading(true);
      get(`/api/admin/users?action=${kind}&id=${encodeURIComponent(user.id)}`)
        .then((response) => setThread(response.data?.[kind] || []))
        .catch((err) => flash('error', err.message || 'Could not load user details.'))
        .finally(() => setDialogLoading(false));
    }
  };
  const resetAvatar = async (user) => {
    if (!window.confirm(`Reset ${user.name || user.username}'s avatar?`)) return;
    try {
      await post('/api/admin/users', { action: 'reset-avatar', id: user.id });
      setRows((current) => current.map((row) => row.id === user.id ? { ...row, avatar_url: null } : row));
      flash('success', 'User avatar reset.');
    } catch (err) {
      flash('error', err.message || 'Could not reset this avatar.');
    }
  };
  const submitMessage = async (event) => {
    event.preventDefault();
    if (!dialog || !message.trim() || dialogBusy) return;
    setDialogBusy(true);
    try {
      await post('/api/admin/users', { action: 'send-message', id: dialog.user.id, message: message.trim() });
      setMessage('');
      const response = await get(`/api/admin/users?action=messages&id=${encodeURIComponent(dialog.user.id)}`);
      setThread(response.data?.messages || []);
      flash('success', 'Message sent.');
    } catch (err) {
      flash('error', err.message || 'Could not send this message.');
    } finally {
      setDialogBusy(false);
    }
  };
  const deleteUser = async () => {
    if (!dialog || dialogBusy) return;
    setDialogBusy(true);
    try {
      await post('/api/admin/users', { action: 'delete', id: dialog.user.id });
      setDialog(null);
      await load();
      flash('success', 'User removed.');
    } catch (err) {
      flash('error', err.message || 'Could not delete this user.');
    } finally {
      setDialogBusy(false);
    }
  };
  const visibleRows = activeOnly ? rows.filter((user) => user.is_online) : rows;

  return (
    <>
    <div className="admin-stats-grid">
      <div className="admin-stat-card"><div><p className="admin-stat-value">{rows.length}</p><p className="admin-stat-label">Total Users</p></div><div className="admin-stat-icon"><Icon name="users" className="w-5 h-5" /></div></div>
    </div>
    <div className="admin-panel">
      <div className="admin-panel-head">
        <span className="admin-panel-title">All Users</span>
        <button type="button" className={'admin-btn admin-btn-ghost admin-btn-sm' + (activeOnly ? ' is-active' : '')}
          aria-pressed={activeOnly} onClick={() => setActiveOnly((current) => !current)}>
          <Icon name="bolt" className="w-4 h-4" /> Active Users ({rows.filter((user) => user.is_online).length})
        </button>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>User</th><th>Role</th><th>Plan</th><th>Status</th><th>Joined</th><th></th></tr></thead>
          <tbody id="table-body">
            {visibleRows.length ? visibleRows.map((u) => {
              const suspended = u.status === 'suspended';
              const self = me && u.id === me.id;
              return (
                <tr key={u.id} data-id={u.id}>
                  <td><div className="admin-row-flex"><UserAvatar user={u} size={34} className="admin-user-avatar" />
                    <div><p className="admin-cell-title">{u.username}</p><p className="admin-cell-sub">{u.email || ''}</p>{u.avatar_url && <button type="button" className="admin-reset-avatar" onClick={() => resetAvatar(u)}>Reset avatar</button>}</div></div></td>
                  <td><select className="admin-select" data-field="role" disabled={self} value={roles[u.id] || (u.role === 'admin' ? 'admin' : 'user')} onChange={(e) => {
                    const role = e.target.value;
                    setRoles((current) => ({ ...current, [u.id]: role }));
                    act({ action: 'update', id: u.id, role }, 'User role updated.');
                  }}>
                    <option value="user">User</option><option value="admin">Admin</option></select></td>
                  <td>{u.plan || 'Free'}</td>
                  <td><button type="button" className={'admin-badge admin-badge--' + (suspended ? 'suspended' : 'active')} disabled={self}
                    title={suspended ? 'Reactivate user' : 'Suspend user'}
                    onClick={() => act({ action: 'update', id: u.id, status: suspended ? 'active' : 'suspended' }, 'User status updated.')}>{u.status || 'active'}</button></td>
                  <td className="text-gray-500">{u.joined || '—'}</td>
                  <td><div className="flex gap-2 justify-end">
                    <button type="button" className="admin-icon-btn" title="View visit history" aria-label={`View ${u.username}'s visit history`} onClick={() => openDialog(u, 'visits')}><Icon name="eye" className="w-4 h-4" /></button>
                    <button type="button" className="admin-icon-btn" title="Send message" aria-label={`Message ${u.username}`} onClick={() => openDialog(u, 'messages')}><Icon name="mail" className="w-4 h-4" /></button>
                    {!self && <button type="button" className="admin-icon-btn admin-icon-btn--danger" title="Delete user" aria-label={`Delete ${u.username}`} onClick={() => openDialog(u, 'delete')}><Icon name="trash" className="w-4 h-4" /></button>}
                  </div></td>
                </tr>
              );}) : <tr><td colSpan={6} className="admin-table-empty">{activeOnly ? 'No users are currently active.' : 'No users yet.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    <div className={'admin-modal-overlay admin-glass-overlay admin-user-dialog-overlay' + (dialog ? ' is-open' : '')}
      onClick={(event) => { if (event.target === event.currentTarget && !dialogBusy) setDialog(null); }}>
      {dialog?.kind === 'delete' ? (
        <div className="admin-modal admin-glass-modal admin-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="user-delete-heading">
          <div className="admin-delete-mark"><Icon name="trash" className="w-5 h-5" /></div>
          <h2 id="user-delete-heading">Delete this user?</h2><p><strong>{dialog.user.username}</strong> and their account data will be permanently removed.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-ghost" disabled={dialogBusy} onClick={() => setDialog(null)}>Cancel</button><button type="button" className="admin-btn admin-btn-danger" disabled={dialogBusy} onClick={deleteUser}>{dialogBusy ? 'Deleting…' : 'Delete user'}</button></div>
        </div>
      ) : dialog && (
        <div className="admin-modal admin-glass-modal admin-user-modal" role="dialog" aria-modal="true" aria-labelledby="user-dialog-heading">
          <div className="admin-glass-heading"><div><p className="admin-glass-kicker">USER DETAILS</p><h2 id="user-dialog-heading">{dialog.kind === 'visits' ? 'Website visits' : `Message ${dialog.user.username}`}</h2></div>
            <button type="button" className="admin-icon-btn" aria-label="Close dialog" onClick={() => setDialog(null)}><Icon name="close" className="w-4 h-4" /></button></div>
          {dialog.kind === 'visits' ? (
            <><p className="admin-user-visit-total">{dialogLoading ? 'Loading visit history…' : `${thread.length} visit${thread.length === 1 ? '' : 's'} recorded`}</p>
              <div className="admin-user-thread">{!dialogLoading && (thread.length ? thread.map((visit) => <div className="admin-user-message" key={visit.id}><strong>{visit.path}</strong><time>{new Date(visit.timestamp).toLocaleString()}</time></div>) : <p className="admin-table-empty">No visits associated with this account yet.</p>)}</div></>
          ) : (
            <>
              <div className="admin-user-thread">{dialogLoading ? <p className="admin-table-empty">Loading messages…</p> : (thread.length ? thread.map((item) => <div className={'admin-user-message' + (item.sender === 'admin' ? ' is-admin' : '')} key={item.id}><strong>{item.sender === 'admin' ? 'Admin' : dialog.user.username}</strong><p>{item.message}</p><time>{new Date(item.timestamp).toLocaleString()}</time></div>) : <p className="admin-table-empty">No messages in this conversation yet.</p>)}</div>
              <form className="admin-user-message-form" onSubmit={submitMessage}><textarea className="admin-textarea" rows={3} maxLength={1000} required placeholder="Write a direct message…" value={message} onChange={(event) => setMessage(event.target.value)} />
                <button type="submit" className="admin-btn admin-btn-primary" disabled={dialogBusy || !message.trim()}>{dialogBusy ? 'Sending…' : 'Send message'}</button></form>
            </>
          )}
        </div>
      )}
    </div>
    </>
  );
}

// ---------------- Upload ----------------
function UploadInner() {
  const flash = useFlash();
  const [kind, setKind] = useState('video');
  const [uploadedView, setUploadedView] = useState('movies');
  const [uploadedMovies, setUploadedMovies] = useState([]);
  const [uploadedPosts, setUploadedPosts] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const file = useRef(null);
  useEffect(() => {
    Promise.all([get('/api/admin/movies'), get('/api/updates?limit=3')])
      .then(([moviesResponse, postsResponse]) => {
        setUploadedMovies((moviesResponse.data?.movies || []).flatMap((movie) => (
          (movie.video_urls || []).map((videoUrl) => ({
            id: `${movie.slug}-${videoUrl}`, slug: movie.slug, title: movie.title, url: videoUrl,
          }))
        )));
        setUploadedPosts(postsResponse.data?.updates || []);
      })
      .catch((error) => flash('error', error.message || 'Could not load uploaded items.'))
      .finally(() => setListLoading(false));
  }, [flash]);
  const upload = () => {
    if (!file.current || !file.current.files.length) { flash('error', 'Choose a file first.'); return; }
    const fd = new FormData();
    fd.append('kind', kind); fd.append('file', file.current.files[0]);
    setBusy(true); setUrl('');
    post('/api/admin/upload', fd)
      .then((res) => { setBusy(false); setUrl(window.location.origin + res.data.url); flash('success', 'Upload complete.'); })
      .catch((err) => { setBusy(false); flash('error', err.message); });
  };
  const copyVideoLink = async (videoUrl) => {
    const directUrl = videoUrl.startsWith('/') ? `${window.location.origin}${videoUrl}` : videoUrl;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(directUrl);
      else {
        const input = document.createElement('textarea');
        input.value = directUrl;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Clipboard access is unavailable.');
      }
      flash('success', 'Video link copied.');
    } catch (error) {
      flash('error', error.message || 'Could not copy the video link.');
    }
  };
  const removeVideo = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const response = await post('/api/admin/upload', {
        action: 'delete-video', slug: deleteTarget.slug, url: deleteTarget.url,
      });
      setUploadedMovies((current) => current.filter((movie) => movie.id !== deleteTarget.id));
      setDeleteTarget(null);
      flash('success', response.message || 'Video source deleted.');
    } catch (error) {
      flash('error', error.message || 'Could not delete the video source.');
    } finally {
      setDeleting(false);
    }
  };
  return (
    <div className="admin-panel">
      <div className="admin-panel-head"><span className="admin-panel-title">Upload a File</span></div>
      <div className="admin-panel-body">
        <div className="admin-form-grid">
          <div className="admin-field"><label className="admin-label">File type</label>
            <select id="upload-kind" className="admin-select" value={kind} onChange={(e) => setKind(e.target.value)}><option value="video">Video</option><option value="poster">Poster image</option></select></div>
          <div className="admin-field"><label className="admin-label">File</label><input type="file" id="upload-file" className="admin-input" ref={file} /></div>
        </div>
        <button type="button" id="upload-btn" className="admin-btn admin-btn-primary" onClick={upload}><Icon name="upload" className="w-4 h-4" /> Upload</button>
        {busy && <div id="upload-progress" className="mt-4 text-sm text-gray-400">Uploading…</div>}
        {url && (
          <div id="upload-result" className="mt-4 admin-panel" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <div className="admin-panel-body">
              <p className="text-sm text-gray-300 mb-2">Uploaded — copy this URL into a title's episode list (Movies &amp; Series):</p>
              <input type="text" id="upload-url" className="admin-input" readOnly value={url} onClick={(e) => e.target.select()} />
            </div>
          </div>
        )}
        <section className="admin-uploaded-items" aria-label="Uploaded content">
          <div className="admin-source-toggle" role="group" aria-label="Uploaded content type">
            <button type="button" className={uploadedView === 'movies' ? 'is-active' : ''} aria-pressed={uploadedView === 'movies'} onClick={() => setUploadedView('movies')}>Uploaded Movies</button>
            <button type="button" className={uploadedView === 'posts' ? 'is-active' : ''} aria-pressed={uploadedView === 'posts'} onClick={() => setUploadedView('posts')}>Uploaded Posts</button>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Title</th><th>Direct URL / Link</th>{uploadedView === 'movies' && <th>Actions</th>}</tr></thead>
              <tbody>
                {listLoading ? <tr><td colSpan={uploadedView === 'movies' ? 3 : 2} className="admin-table-empty">Loading uploaded items…</td></tr>
                  : uploadedView === 'movies' ? (uploadedMovies.length ? uploadedMovies.map((movie) => {
                    const directUrl = movie.url.startsWith('/') ? `${window.location.origin}${movie.url}` : movie.url;
                    return <tr key={movie.id}><td className="admin-cell-title">{movie.title}</td><td><a className="admin-uploaded-link" href={directUrl} target="_blank" rel="noreferrer">{directUrl}</a></td>
                      <td><div className="flex justify-end gap-2">
                        <button type="button" className="admin-icon-btn" title="Copy video link" aria-label={`Copy link for ${movie.title}`} onClick={() => copyVideoLink(movie.url)}><Icon name="copy" className="w-4 h-4" /></button>
                        <button type="button" className="admin-icon-btn admin-icon-btn--danger" title="Delete video source" aria-label={`Delete video source for ${movie.title}`} onClick={() => setDeleteTarget(movie)}><Icon name="trash" className="w-4 h-4" /></button>
                      </div></td></tr>;
                  }) : <tr><td colSpan={3} className="admin-table-empty">No uploaded movie sources found.</td></tr>)
                    : (uploadedPosts.length ? uploadedPosts.map((postItem) => {
                      const postUrl = `${window.location.origin}/#cn-footer-update-${postItem.id}`;
                      return <tr key={postItem.id}><td className="admin-cell-title">{postItem.movie_title || postItem.message || 'Update'}</td><td><a className="admin-uploaded-link" href={postUrl} target="_blank" rel="noreferrer">{postUrl}</a></td></tr>;
                    }) : <tr><td colSpan={2} className="admin-table-empty">No uploaded posts found.</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <div className={'admin-modal-overlay admin-glass-overlay admin-user-dialog-overlay' + (deleteTarget ? ' is-open' : '')}
        onClick={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null); }}>
        {deleteTarget && <div className="admin-modal admin-glass-modal admin-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="upload-delete-heading">
          <div className="admin-delete-mark"><Icon name="trash" className="w-5 h-5" /></div>
          <h2 id="upload-delete-heading">Delete this video source?</h2>
          <p>This will remove <strong>{deleteTarget.title}</strong>&apos;s source from the catalog. A local upload is deleted only when no other title uses it.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="admin-btn admin-btn-danger" disabled={deleting} onClick={removeVideo}>{deleting ? 'Deleting…' : 'Delete source'}</button></div>
        </div>}
      </div>
    </div>
  );
}

// ---------------- Analytics ----------------
const StatCard = ({ icon, label, value }) => (
  <div className="admin-stat-card"><div><p className="admin-stat-value">{value}</p><p className="admin-stat-label">{label}</p></div><div className="admin-stat-icon"><Icon name={icon} className="w-5 h-5" /></div></div>
);
function AnalyticsInner() {
  const [d, setD] = useState(null);
  useEffect(() => { get('/api/admin/dashboard?view=analytics&days=30').then((r) => setD(r.data)).catch(() => {}); }, []);
  const pages = d ? Object.entries(d.top_pages || {}) : [];
  return (
    <>
      <div className="admin-stats-grid" id="stats-grid">
        {d && <>
          <StatCard icon="chart" label="Total Visits (30d)" value={d.total_visits} />
          <StatCard icon="users" label="Unique Visitors" value={d.unique_ip_hashes} />
          <StatCard icon="devices" label="Devices Tracked" value={Object.keys(d.by_device || {}).length} />
        </>}
      </div>
      <div className="admin-panel"><div className="admin-panel-head"><span className="admin-panel-title">Top Pages</span></div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Path</th><th>Visits</th></tr></thead>
          <tbody id="pages-body">{d && (pages.length ? pages.map(([p, c]) => <tr key={p}><td className="admin-cell-title">{p}</td><td>{c}</td></tr>) : <tr><td colSpan={2} className="admin-table-empty">No traffic recorded yet.</td></tr>)}</tbody></table></div></div>
    </>
  );
}

// ---------------- Visitors ----------------
function VisitorsInner() {
  const flash = useFlash();
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const load = useCallback(() => get('/api/admin/dashboard?view=visitors&limit=100')
    .then((response) => {
      setRows(response.data?.visits || []);
      setTotal(Number(response.data?.total_visitors) || 0);
    })
    .catch((error) => flash('error', error.message || 'Could not load visitor records.')), [flash]);
  useEffect(() => { load(); }, [load]);
  const removeVisit = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await post('/api/admin/dashboard', { action: 'delete_visit', id: deleteTarget.id });
      setDeleteTarget(null);
      await load();
      flash('success', 'Visitor record removed.');
    } catch (error) {
      flash('error', error.message || 'Could not remove visitor record.');
    } finally {
      setDeleting(false);
    }
  };
  return (
    <>
      <div className="admin-stats-grid"><StatCard icon="eye" label="Total Visitors" value={total} /></div>
      <div className="admin-panel"><div className="admin-panel-head"><span className="admin-panel-title">Recent Visits</span></div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>Path</th><th>Location</th><th>Device</th><th>Browser</th><th>Referrer</th><th></th></tr></thead>
          <tbody id="table-body">{rows && (rows.length ? rows.map((v, i) => (
            <tr key={v.id || i}><td className="text-gray-500">{v.timestamp || ''}</td><td className="admin-cell-title">{v.path || '/'}</td><td>{v.location || 'Unknown'}</td><td>{v.device || 'Unknown'}</td><td>{v.browser || 'Unknown'}</td><td className="text-gray-500">{v.referrer || '—'}</td><td><button type="button" className="admin-icon-btn admin-icon-btn--danger" aria-label="Delete visitor record" title="Delete visitor record" onClick={() => setDeleteTarget(v)}><Icon name="trash" className="w-4 h-4" /></button></td></tr>
          )) : <tr><td colSpan={7} className="admin-table-empty">No visits recorded yet.</td></tr>)}</tbody></table></div></div>
      <div className={'admin-modal-overlay admin-glass-overlay admin-user-dialog-overlay' + (deleteTarget ? ' is-open' : '')}
        onClick={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null); }}>
        {deleteTarget && <div className="admin-modal admin-glass-modal admin-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="visitor-delete-heading">
          <div className="admin-delete-mark"><Icon name="trash" className="w-5 h-5" /></div>
          <h2 id="visitor-delete-heading">Delete this visitor record?</h2><p>This visit from <strong>{deleteTarget.path || '/'}</strong> will be permanently removed.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="admin-btn admin-btn-danger" disabled={deleting} onClick={removeVisit}>{deleting ? 'Deleting…' : 'Delete record'}</button></div>
        </div>}
      </div>
    </>
  );
}

// ---------------- Settings ----------------
function SettingsInner() {
  const flash = useFlash();
  const [s, setS] = useState({ site_name: '', tagline: '', contact_email: '', description: '', maintenance_mode: false, tmdb_enabled: false });
  useEffect(() => {
    get('/api/admin/settings').then((r) => { const d = r.data.settings; setS((cur) => { const n = { ...cur }; Object.keys(cur).forEach((k) => { if (k in d) n[k] = typeof cur[k] === 'boolean' ? !!d[k] : d[k]; }); return n; }); }).catch(() => {});
  }, []);
  const set = (k) => (e) => setS((c) => ({ ...c, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = (e) => {
    e.preventDefault();
    post('/api/admin/settings', { site_name: s.site_name, tagline: s.tagline, description: s.description, contact_email: s.contact_email, maintenance_mode: s.maintenance_mode ? '1' : '0', tmdb_enabled: s.tmdb_enabled ? '1' : '0' })
      .then(() => flash('success', 'Settings saved.')).catch((err) => flash('error', err.message));
  };
  return (
    <div className="admin-panel"><div className="admin-panel-head"><span className="admin-panel-title">General</span></div>
      <div className="admin-panel-body"><form id="settings-form" onSubmit={save}>
        <div className="admin-form-grid">
          <div className="admin-field"><label className="admin-label">Site name</label><input type="text" name="site_name" className="admin-input" value={s.site_name} onChange={set('site_name')} /></div>
          <div className="admin-field"><label className="admin-label">Tagline</label><input type="text" name="tagline" className="admin-input" value={s.tagline} onChange={set('tagline')} /></div>
          <div className="admin-field"><label className="admin-label">Contact email</label><input type="email" name="contact_email" className="admin-input" value={s.contact_email} onChange={set('contact_email')} /></div>
        </div>
        <div className="admin-field"><label className="admin-label">Description</label><textarea name="description" className="admin-textarea" rows={3} value={s.description} onChange={set('description')}></textarea></div>
        <div className="admin-field"><label className="flex items-center gap-2.5 text-sm text-white"><input type="checkbox" name="maintenance_mode" className="admin-check" checked={s.maintenance_mode} onChange={set('maintenance_mode')} /> Maintenance mode</label></div>
        <div className="admin-field"><label className="flex items-center gap-2.5 text-sm text-white"><input type="checkbox" name="tmdb_enabled" className="admin-check" checked={s.tmdb_enabled} onChange={set('tmdb_enabled')} /> TMDB integration enabled</label></div>
        <button type="submit" className="admin-btn admin-btn-primary">Save Settings</button>
      </form></div></div>
  );
}

// ---------------- System ----------------
function SysRow({ label, ok, text }) {
  return (
    <tr><td className="admin-cell-title" style={{ width: '280px' }}>{label}</td>
      <td>{text || ''} {typeof ok === 'boolean' && <span className={'admin-badge admin-badge--' + (ok ? 'active' : 'suspended')}>{ok ? 'OK' : 'Missing'}</span>}</td></tr>
  );
}
function SystemInner() {
  const [s, setS] = useState(null);
  useEffect(() => { get('/api/admin/dashboard?view=system').then((r) => setS(r.data)).catch(() => {}); }, []);
  return (
    <div className="admin-panel"><div className="admin-panel-head"><span className="admin-panel-title">Environment</span></div>
      <div className="admin-table-wrap"><table className="admin-table"><tbody id="table-body">
        {s && <>
          <SysRow label="Runtime Version" text={s.php_version} />
          <SysRow label="Server Software" text={s.server_software} />
          <SysRow label="OS" text={s.os} />
          <SysRow label="Memory Limit" text={s.memory_limit} />
          <SysRow label="Upload Max Filesize" text={s.upload_max_filesize} />
          <SysRow label="Post Max Size" text={s.post_max_size} />
          <SysRow label="fetch (TMDB requests)" ok={s.curl_enabled} />
          <SysRow label="TMDB API Key Configured" ok={s.tmdb_api_key_set} />
          <SysRow label="ffprobe (video duration probing)" ok={s.ffprobe_available} />
          <SysRow label="Data Store (JSON files)" ok={s.db_connected} />
          <SysRow label="Storage Directory Writable" ok={s.storage_writable} />
          <SysRow label="Uploads Directory Writable" ok={s.uploads_writable} />
        </>}
      </tbody></table></div></div>
  );
}

export const Users = () => <AdminLayout active="users" title="Users" subtitle="Manage roles, plans, and account status"><UsersInner /></AdminLayout>;
export const Upload = () => <AdminLayout active="upload" title="Upload Video" subtitle="Upload a video or poster and get back a URL to attach to a title"><UploadInner /></AdminLayout>;
export const Analytics = () => <AdminLayout active="analytics" title="Analytics" subtitle="Traffic over the last 30 days"><AnalyticsInner /></AdminLayout>;
export const Visitors = () => <AdminLayout active="visitors" title="Visitors" subtitle="Most recent visits (up to 100)"><VisitorsInner /></AdminLayout>;
export const Settings = () => <AdminLayout active="settings" title="Settings" subtitle="Site-wide configuration"><SettingsInner /></AdminLayout>;
export const System = () => <AdminLayout active="system" title="System" subtitle="Server and environment health"><SystemInner /></AdminLayout>;
