import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth, useRequireAuth } from '../lib/auth';
import { get } from '../lib/api';
import { useBodyClass } from '../lib/usePageMeta';
import usePageMeta from '../lib/usePageMeta';
import UserAvatar from '../components/UserAvatar';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', href: 'admin/dashboard.html', icon: 'grid' },
  { key: 'movies', label: 'Movies & Series', href: 'admin/movies.html', icon: 'film' },
  { key: 'upload', label: 'Upload Video', href: 'admin/upload.html', icon: 'upload' },
  { key: 'users', label: 'Users', href: 'admin/users.html', icon: 'users' },
  { key: 'messages', label: 'Messages', href: 'admin/messages.html', icon: 'comment' },
  { key: 'visitors', label: 'Visitors', href: 'admin/visitors.html', icon: 'eye' },
  { key: 'owner-profile', label: 'Owner Profile', href: 'admin/owner-profile.html', icon: 'user' },
];

const FlashCtx = createContext(() => {});
/** flash('success' | 'error', message) — auto-dismissed admin toast. */
export const useFlash = () => useContext(FlashCtx);

export default function AdminLayout({ active, title, subtitle, children }) {
  useBodyClass('admin-body');
  usePageMeta(`${title} — CineNova Admin`);
  const user = useRequireAuth({ admin: true });
  const auth = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [flashes, setFlashes] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [unreadCount, setUnreadCount] = useState(0);
  const flashTimers = useRef(new Map());
  const previousUnread = useRef(null);
  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);

  const dismissFlash = useCallback((id) => {
    const timer = flashTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    flashTimers.current.delete(id);
    setFlashes((current) => current.filter((item) => item.id !== id));
  }, []);
  const flash = useCallback((type, message) => {
    const id = Math.random().toString(36).slice(2);
    setFlashes((current) => [{ id, type, message: String(message) }, ...current]);
    flashTimers.current.set(id, window.setTimeout(() => dismissFlash(id), 4000));
  }, [dismissFlash]);
  useEffect(() => () => {
    flashTimers.current.forEach((timer) => window.clearTimeout(timer));
    flashTimers.current.clear();
  }, []);
  useEffect(() => { setOpen(false); setProfileOpen(false); }, [active]);
  useEffect(() => {
    if (!profileOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setProfileOpen(false);
      profileButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileOpen]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const checkMessages = async () => {
      try {
        const response = await get('/api/admin/messages?action=unread-count');
        if (!active) return;
        const count = Math.max(0, Number(response.data?.unread_count) || 0);
        if (previousUnread.current !== null && count > previousUnread.current) {
          flash('success', 'New user messages or comments have arrived.');
        }
        previousUnread.current = count;
        setUnreadCount(count);
      } catch (error) {
        if (active) console.warn('Could not check the admin inbox.', error);
      }
    };
    checkMessages();
    const timer = window.setInterval(checkMessages, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [flash, user?.id]);

  if (!user) return <div className="admin-shell" id="admin-shell-root"></div>;
  const displayName = String(user.name || user.username || 'Admin').trim();
  const liveDate = new Intl.DateTimeFormat(undefined, {
    weekday: 'long', day: '2-digit', month: 'short', year: 'numeric',
  }).format(now);
  const liveDateCompact = new Intl.DateTimeFormat(undefined, {
    month: 'short', day: 'numeric',
  }).format(now);
  const liveTime = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit', minute: '2-digit',
  }).format(now);
  const logout = async () => {
    setProfileOpen(false);
    try {
      await auth.logout();
      navigate('login.html');
    } catch (error) {
      flash('error', error.message || 'Could not log out. Please try again.');
    }
  };

  return (
    <div className="admin-shell" id="admin-shell-root">
      <div className="admin-toast-region" aria-live="polite" aria-relevant="additions">
        {flashes.map((item) => (
          <div key={item.id} className={'admin-toast admin-toast--' + item.type} role={item.type === 'error' ? 'alert' : 'status'}>
            <span className="admin-toast-icon" aria-hidden="true">{item.type === 'error' ? '!' : '✓'}</span>
            <p className="admin-toast-message">{item.message}</p>
            <button type="button" className="admin-toast-close" aria-label="Dismiss notification" onClick={() => dismissFlash(item.id)}>&times;</button>
          </div>
        ))}
      </div>
      <button type="button" className={'admin-sidebar-overlay' + (open ? ' is-open' : '')} id="admin-sidebar-overlay" aria-label="Close admin navigation" onClick={() => setOpen(false)}></button>
      <aside className={'admin-sidebar' + (open ? ' is-open' : '')} id="admin-sidebar">
        <Link href="admin/dashboard.html" className="admin-sidebar-brand">
          <img src="/images/logo.png" alt="" className="admin-brand-logo" width="615" height="640" />
          <span className="admin-brand-copy"><strong>Cine<span>Nova</span></strong><small>Admin Console</small></span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          <p className="admin-nav-group-label">Main Menu</p>
          {NAV.map((item) => (
            <Link key={item.key} href={item.href} aria-current={item.key === active ? 'page' : undefined} className={'admin-nav-link ' + (item.key === active ? 'is-active' : '')}>
              <Icon name={item.icon} className="w-[1.15rem] h-[1.15rem]" /><span>{item.label}</span>
              {item.key === 'messages' && unreadCount > 0 && <span className="admin-nav-unread-badge" aria-label={`${unreadCount} unread items`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar-footer" ref={profileRef}>
          {profileOpen && (
            <div className="admin-profile-menu" role="menu" aria-label="Admin account">
              <Link href="admin/settings.html" role="menuitem" className="admin-profile-menu-item" onClick={() => setProfileOpen(false)}>
                <Icon name="cog" className="w-4 h-4" /><span>Settings</span>
              </Link>
              <Link href="index.html" role="menuitem" className="admin-profile-menu-item" onClick={() => setProfileOpen(false)}>
                <Icon name="home" className="w-4 h-4" /><span>View Site</span>
              </Link>
              <button type="button" role="menuitem" className="admin-profile-menu-item is-danger" onClick={logout}>
                <Icon name="logout" className="w-4 h-4" /><span>Logout</span>
              </button>
            </div>
          )}
          <button
            ref={profileButtonRef}
            type="button"
            className="admin-user-trigger"
            aria-haspopup="menu"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((value) => !value)}
          >
            <UserAvatar user={user} size={38} className="admin-user-avatar" />
            <span className="admin-user-copy"><strong>{displayName}</strong><small>Administrator</small></span>
            <Icon name="chevron-down" className={'admin-user-chevron' + (profileOpen ? ' is-open' : '')} />
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <div className="flex items-center gap-3">
            <button type="button" className="admin-menu-btn" id="admin-menu-btn" aria-label="Toggle admin navigation" aria-expanded={open} onClick={() => setOpen((o) => !o)}><Icon name="menu" className="w-5 h-5" /></button>
            <span className="admin-topbar-mark" aria-hidden="true"><Icon name={NAV.find((item) => item.key === active)?.icon || 'grid'} className="w-5 h-5" /></span>
            <div><p className="admin-page-title" id="admin-page-title">{title}</p><p className="admin-page-subtitle" id="admin-page-subtitle">{subtitle || ''}</p></div>
          </div>
          <div className="admin-topbar-actions">
            <div className="admin-live-clock" aria-label={`Current date and time: ${liveDate}, ${liveTime}`}>
              <strong className="admin-live-date-full">{liveDate}</strong>
              <strong className="admin-live-date-compact">{liveDateCompact}</strong>
              <time dateTime={now.toISOString()}>{liveTime}</time>
            </div>
            <span className="admin-notification-indicator" role="img" aria-label="Notifications">
              <Icon name="bell" className="w-[1.05rem] h-[1.05rem]" />
              <span className="admin-notification-dot" aria-hidden="true" />
            </span>
            <Link href="index.html" className="admin-topbar-site-link"><Icon name="home" className="w-4 h-4" /><span>View Site</span></Link>
          </div>
        </header>
        <div className="admin-content" id="admin-content">
          <FlashCtx.Provider value={flash}>{children}</FlashCtx.Provider>
        </div>
      </main>
    </div>
  );
}
