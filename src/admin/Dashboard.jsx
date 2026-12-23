import { useEffect, useState } from 'react';
import AdminLayout from './AdminLayout';
import Icon from '../lib/Icon';
import { get } from '../lib/api';

export default function Dashboard() {
  const [d, setD] = useState(null);
  useEffect(() => { get('/api/admin/dashboard?view=summary').then((r) => setD(r.data)).catch(() => {}); }, []);
  const stats = d ? [
    { icon: 'film', label: 'Total Titles', value: d.total_titles }, { icon: 'grid', label: 'Movies', value: d.movie_count },
    { icon: 'tv', label: 'Series', value: d.series_count }, { icon: 'users', label: 'Users', value: d.total_users },
    { icon: 'tag', label: 'Categories', value: d.total_categories }, { icon: 'globe', label: 'Countries', value: d.total_countries },
    { icon: 'eye', label: 'Visits Today', value: d.visits_today }, { icon: 'chart', label: 'Total Visits', value: d.visits_total },
  ] : [];
  return (
    <AdminLayout active="dashboard" title="Dashboard" subtitle="Overview of your library and traffic">
      <div className="admin-stats-grid" id="stats-grid">
        {stats.map((s) => (
          <div className="admin-stat-card" key={s.label}>
            <div><p className="admin-stat-value">{s.value}</p><p className="admin-stat-label">{s.label}</p></div>
            <div className="admin-stat-icon"><Icon name={s.icon} className="w-5 h-5" /></div>
          </div>
        ))}
      </div>
      <div className="admin-panel">
        <div className="admin-panel-head"><span className="admin-panel-title">Recently Added</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Title</th><th>Type</th></tr></thead>
            <tbody id="recent-body">
              {d && ((d.recent_titles || []).length
                ? d.recent_titles.map((t) => (
                  <tr key={t.slug}><td className="admin-cell-title">{t.title}</td><td><span className={'admin-badge admin-badge--' + t.media_type}>{t.media_type === 'tv' ? 'Series' : 'Movie'}</span></td></tr>))
                : <tr><td colSpan={2} className="admin-table-empty">No titles yet — add one from Movies & Series.</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
