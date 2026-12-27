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
  const [resettingAvatar, setResettingAvatar] = useState(null);
  const load = useCallback(() => get('/api/admin/users').then((r) => { const u = (r.data && r.data.users) || []; setRows(u); setRoles({}); }).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const act = (body, okMsg, withCatch = true) => {
    const p = post('/api/admin/users', body).then(() => { flash('success', okMsg); load(); });
    return withCatch ? p.catch((err) => flash('error', err.message)) : p;
  };
  const resetAvatar = async (user) => {
    if (!window.confirm(`Reset ${user.name || user.username}'s avatar?`)) return;
    setResettingAvatar(user.id);
    try {
      await post('/api/admin/users', { action: 'reset-avatar', id: user.id });
      setRows((current) => current.map((row) => row.id === user.id ? { ...row, avatar_url: null } : row));
      flash('success', 'User avatar reset.');
    } catch (err) {
      flash('error', err.message || 'Could not reset this avatar.');
    } finally {
      setResettingAvatar(null);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head"><span className="admin-panel-title">All Users</span></div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>User</th><th>Role</th><th>Plan</th><th>Status</th><th>Joined</th><th></th></tr></thead>
          <tbody id="table-body">
            {rows.length ? rows.map((u) => {
              const suspended = u.status === 'suspended';
              const self = me && u.id === me.id;
              return (
                <tr key={u.id} data-id={u.id}>
                  <td><div className="admin-row-flex"><UserAvatar user={u} size={34} className="admin-user-avatar" />
                    <div><p className="admin-cell-title">{u.username}</p><p className="admin-cell-sub">{u.email || ''}</p></div></div></td>
                  <td><select className="admin-select" data-field="role" disabled={self} value={roles[u.id] || (u.role === 'admin' ? 'admin' : 'user')} onChange={(e) => setRoles((r) => ({ ...r, [u.id]: e.target.value }))}>
                    <option value="user">User</option><option value="admin">Admin</option></select></td>
                  <td>{u.plan || 'Free'}</td>
                  <td><span className={'admin-badge admin-badge--' + (suspended ? 'suspended' : 'active')}>{u.status || 'active'}</span></td>
                  <td className="text-gray-500">{u.joined || '—'}</td>
                  <td><div className="flex gap-2 justify-end">
                    <button className="admin-btn admin-btn-ghost admin-btn-sm" data-action="save" onClick={() => act({ action: 'update', id: u.id, role: roles[u.id] || (u.role === 'admin' ? 'admin' : 'user') }, 'User updated.')}>Save</button>
                    {u.avatar_url && <button className="admin-btn admin-btn-ghost admin-btn-sm" data-action="reset-avatar" disabled={resettingAvatar === u.id} onClick={() => resetAvatar(u)}>{resettingAvatar === u.id ? 'Resetting…' : 'Reset Avatar'}</button>}
                    <button className="admin-icon-btn admin-icon-btn--danger" data-action="suspend" title={suspended ? 'Reactivate' : 'Suspend'} onClick={() => act({ action: 'update', id: u.id, status: suspended ? 'active' : 'suspended' }, 'User status updated.', false)}><Icon name={suspended ? 'check' : 'alert'} className="w-4 h-4" /></button>
                    {!self && <button className="admin-icon-btn admin-icon-btn--danger" data-action="delete" title="Delete" onClick={() => { if (window.confirm('Delete this user account?')) act({ action: 'delete', id: u.id }, 'User removed.'); }}><Icon name="trash" className="w-4 h-4" /></button>}
                  </div></td>
                </tr>
              );
            }) : <tr><td colSpan={6} className="admin-table-empty">No users yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- Upload ----------------
function UploadInner() {
  const flash = useFlash();
  const [kind, setKind] = useState('video');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const file = useRef(null);
  const upload = () => {
    if (!file.current || !file.current.files.length) { flash('error', 'Choose a file first.'); return; }
    const fd = new FormData();
    fd.append('kind', kind); fd.append('file', file.current.files[0]);
    setBusy(true); setUrl('');
    post('/api/admin/upload', fd)
      .then((res) => { setBusy(false); setUrl(window.location.origin + res.data.url); flash('success', 'Upload complete.'); })
      .catch((err) => { setBusy(false); flash('error', err.message); });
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
  const [rows, setRows] = useState(null);
  useEffect(() => { get('/api/admin/dashboard?view=visitors&limit=100').then((r) => setRows((r.data && r.data.visits) || [])).catch(() => {}); }, []);
  return (
    <div className="admin-panel"><div className="admin-panel-head"><span className="admin-panel-title">Recent Visits</span></div>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>Path</th><th>Device</th><th>Browser</th><th>Referrer</th></tr></thead>
        <tbody id="table-body">{rows && (rows.length ? rows.map((v, i) => (
          <tr key={v.id || i}><td className="text-gray-500">{v.timestamp || ''}</td><td className="admin-cell-title">{v.path || '/'}</td><td>{v.device || 'Unknown'}</td><td>{v.browser || 'Unknown'}</td><td className="text-gray-500">{v.referrer || '—'}</td></tr>
        )) : <tr><td colSpan={5} className="admin-table-empty">No visits recorded yet.</td></tr>)}</tbody></table></div></div>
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
