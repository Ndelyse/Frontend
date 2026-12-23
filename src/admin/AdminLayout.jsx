import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth, useRequireAuth } from '../lib/auth';
import { useBodyClass } from '../lib/usePageMeta';
import usePageMeta from '../lib/usePageMeta';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', href: 'admin/dashboard.html', icon: 'grid' },
  { key: 'movies', label: 'Movies & Series', href: 'admin/movies.html', icon: 'film' },
  { key: 'categories', label: 'Categories', href: 'admin/categories.html', icon: 'tag' },
  { key: 'countries', label: 'Countries', href: 'admin/countries.html', icon: 'globe' },
  { key: 'upload', label: 'Upload Video', href: 'admin/upload.html', icon: 'upload' },
  { key: 'users', label: 'Users', href: 'admin/users.html', icon: 'users' },
  { key: 'analytics', label: 'Analytics', href: 'admin/analytics.html', icon: 'chart' },
  { key: 'visitors', label: 'Visitors', href: 'admin/visitors.html', icon: 'eye' },
  { key: 'settings', label: 'Settings', href: 'admin/settings.html', icon: 'cog' },
  { key: 'system', label: 'System', href: 'admin/system.html', icon: 'server' },
];

const FlashCtx = createContext(() => {});
/** flash('success' | 'error', message) — banner at the top of the page content for 5s. */
export const useFlash = () => useContext(FlashCtx);

export default function AdminLayout({ active, title, subtitle, children }) {
  useBodyClass('admin-body');
  usePageMeta(`${title} — CineNova Admin`);
  const user = useRequireAuth({ admin: true });
  const auth = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [flashes, setFlashes] = useState([]);

  const flash = useCallback((type, message) => {
    const id = Math.random().toString(36).slice(2);
    setFlashes((f) => [{ id, type, message }, ...f]);
    setTimeout(() => setFlashes((f) => f.filter((x) => x.id !== id)), 5000);
  }, []);
  useEffect(() => { setOpen(false); }, [active]);

  if (!user) return <div className="admin-shell" id="admin-shell-root"></div>;
  const initial = user.username.charAt(0).toUpperCase();
  const logout = async (e) => { e.preventDefault(); await auth.logout(); navigate('login.html'); };

  return (
    <div className="admin-shell" id="admin-shell-root">
      <div className={'admin-sidebar-overlay' + (open ? ' is-open' : '')} id="admin-sidebar-overlay" onClick={() => setOpen(false)}></div>
      <aside className={'admin-sidebar' + (open ? ' is-open' : '')} id="admin-sidebar">
        <Link href="admin/dashboard.html" className="admin-sidebar-brand">
          <img src="/images/logo.png" alt="CineNova" className="h-7 w-7 object-contain" width="615" height="640" />
          <span className="text-base font-bold text-white">Cine<span className="text-orange-500">Nova</span><br /><span className="text-[11px] text-gray-500 font-normal">Admin Panel</span></span>
        </Link>
        <nav className="admin-nav">
          {NAV.map((item) => (
            <Link key={item.key} href={item.href} className={'admin-nav-link ' + (item.key === active ? 'is-active' : '')}>
              <Icon name={item.icon} className="w-[1.15rem] h-[1.15rem]" /><span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-user-chip">
            <div className="admin-user-avatar">{initial}</div>
            <div className="min-w-0"><p className="text-xs font-bold text-white truncate">{user.username}</p><p className="text-[11px] text-gray-500">Administrator</p></div>
          </div>
          <Link href="index.html" className="admin-nav-link mt-2"><Icon name="home" className="w-[1.15rem] h-[1.15rem]" /><span>View Site</span></Link>
          <a href="#" data-action="admin-logout" onClick={logout} className="admin-nav-link" style={{ color: '#fca5a5' }}><Icon name="logout" className="w-[1.15rem] h-[1.15rem]" /><span>Log Out</span></a>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="flex items-center gap-3">
            <button type="button" className="admin-menu-btn" id="admin-menu-btn" onClick={() => setOpen((o) => !o)}><Icon name="menu" className="w-5 h-5" /></button>
            <div><p className="admin-page-title" id="admin-page-title">{title}</p><p className="admin-page-subtitle" id="admin-page-subtitle">{subtitle || ''}</p></div>
          </div>
          <div className="admin-user-avatar">{initial}</div>
        </header>
        <div className="admin-content" id="admin-content">
          {flashes.map((f) => <div key={f.id} className={'admin-flash admin-flash--' + f.type}>{f.message}</div>)}
          <FlashCtx.Provider value={flash}>{children}</FlashCtx.Provider>
        </div>
      </div>
    </div>
  );
}
