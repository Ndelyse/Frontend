import { useEffect, useMemo, useState } from 'react';
import AdminLayout from './AdminLayout';
import Icon from '../lib/Icon';
import { get } from '../lib/api';

export default function Dashboard() {
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    get('/api/admin/dashboard?view=summary')
      .then((response) => {
        if (!response.data || typeof response.data !== 'object') {
          throw new Error('The dashboard returned an invalid summary.');
        }
        if (active) setD(response.data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reload]);

  const stats = useMemo(() => d ? [
    { icon: 'film', label: 'Total Titles', value: d.total_titles },
    { icon: 'grid', label: 'Movies', value: d.movie_count },
    { icon: 'tv', label: 'Series', value: d.series_count },
    { icon: 'users', label: 'Users', value: d.total_users },
  ] : [], [d]);

  return (
    <AdminLayout active="dashboard" title="Dashboard" subtitle="Overview of your library and traffic">
      {error && (
        <div className="admin-flash admin-flash--error" role="alert">
          <span>{error}</span>
          <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={() => setReload((value) => value + 1)}>Retry</button>
        </div>
      )}
      <div className="admin-stats-grid" id="stats-grid">
        {stats.map((s) => (
          <div className="admin-stat-card" key={s.label}>
            <div><p className="admin-stat-value">{s.value}</p><p className="admin-stat-label">{s.label}</p></div>
            <div className="admin-stat-icon"><Icon name={s.icon} className="w-5 h-5" /></div>
          </div>
        ))}
        {loading && !d && <p className="admin-dashboard-status" role="status">Loading dashboard…</p>}
      </div>
      <div className="admin-panel">
        <div className="admin-panel-head"><span className="admin-panel-title">Recently Added</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Title</th><th>Type</th></tr></thead>
            <tbody id="recent-body">
              {d
                ? ((d.recent_titles || []).length
                  ? d.recent_titles.map((t) => (
                  <tr key={t.slug}><td className="admin-cell-title">{t.title}</td><td><span className={'admin-badge admin-badge--' + t.media_type}>{t.media_type === 'tv' ? 'Series' : 'Movie'}</span></td></tr>))
                  : <tr><td colSpan={2} className="admin-table-empty">No titles yet — add one from Movies & Series.</td></tr>)
                : <tr><td colSpan={2} className="admin-table-empty">{loading ? 'Loading recent titles…' : 'Dashboard data is unavailable.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
