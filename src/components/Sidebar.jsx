import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth } from '../lib/auth';
import LiveSearch from './LiveSearch';

const NAV_ITEMS = [
  { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
  { key: 'movies', label: 'Movies', href: 'movies.html', icon: 'film' },
  { key: 'series', label: 'Series', href: 'series.html', icon: 'tv' },
  { key: 'new-releases', label: 'New Releases', href: 'new-releases.html', icon: 'calendar' },
  { key: 'agasobanuye', label: 'Agasobanuye', href: 'agasobanuye.html', icon: 'film' },
];
const MENU_LINK = 'block px-3 py-2 rounded-lg text-[12px] text-gray-300 hover:bg-white/5 hover:text-white transition-colors';
const MENU_ACCENT = 'block px-3 py-2 rounded-lg text-[12px] font-semibold text-orange-400 hover:bg-white/5 transition-colors';

/**
 * Primary navigation with responsive links and shared live movie search.
 */
export default function Sidebar({ activePage = 'home', ownerAction, mobileSearchAtFilters = false, hideHeaderSearch = false }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const user = auth.authenticated ? auth.user : null;
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    const close = () => setMenuOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const logout = async (e) => { e.preventDefault(); await auth.logout(); navigate('/'); };
  const initial = user && user.username ? user.username.charAt(0).toUpperCase() : null;

  return (
    <>
      <aside className="cn-top-nav hidden lg:flex fixed top-0 inset-x-0 z-50 items-center glass-sidebar shadow-2xl" aria-label="Primary">
        <Link href="index.html" className="cn-top-nav-brand flex items-center gap-2 px-3 flex-shrink-0" aria-label="CineNova — home">
          <img src="/images/logo.png" alt="CineNova" className="h-7 w-7 object-contain flex-shrink-0" width="615" height="640" />
          <span className="text-base font-bold text-white tracking-tight leading-none">Cine<span className="text-orange-500">Nova</span></span>
        </Link>
        <nav className="cn-top-nav-links flex items-center gap-1 px-2 overflow-x-auto hide-scrollbar min-w-0">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.key;
            return (
              <Link key={item.key} href={item.href} aria-current={active ? 'page' : undefined}
                className={'sidebar-item flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap ' + (active ? 'is-active' : 'text-gray-400 hover:text-orange-400')}>
                <Icon name={item.icon} className="w-4 h-4 flex-shrink-0" /><span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        {!hideHeaderSearch && <LiveSearch className="desktop-header-search" />}
        <div className="cn-top-nav-account relative flex-shrink-0 flex items-center gap-2">
          {ownerAction && (
            <button type="button" className="owner-trigger" onClick={ownerAction} aria-label="About the owner" aria-haspopup="dialog">
              <Icon name="user" className="w-5 h-5" />
            </button>
          )}
          <button id="profile-toggle" type="button" onClick={(e) => { e.stopPropagation(); setMenuOpen((o) => !o); }}
            className="sidebar-item flex items-center gap-2.5 w-full px-2.5 py-1.5 rounded-lg text-gray-400 hover:text-orange-400 text-[12px] font-medium transition-colors text-left">
            <span id="sidebar-avatar" className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-lg shadow-orange-500/20 flex-shrink-0 text-[9px] font-bold uppercase">
              {initial || <Icon name="user" className="w-3 h-3" />}
            </span>
            <span id="sidebar-username" className="truncate">{user ? user.username : 'Account'}</span>
          </button>
          <div id="profile-dropdown" onClick={(e) => e.stopPropagation()}
            className={'absolute top-full right-0 mt-3 w-52 bg-black/90 backdrop-blur-xl border border-white/10 rounded-xl p-1 shadow-2xl transition-all duration-200 transform origin-top-right ' + (menuOpen ? '' : 'opacity-0 pointer-events-none -translate-y-2 scale-95')}>
            {user ? (
              <>
                <Link href="profile.html" className={MENU_LINK}>My Profile</Link>
                {user.role === 'admin' && <Link href="admin/dashboard.html" className={MENU_ACCENT}>Admin Panel</Link>}
                <a href="#" onClick={logout} className={MENU_LINK}>Log Out</a>
              </>
            ) : (
              <>
                <Link href="login.html" className={MENU_LINK}>Log In</Link>
                <Link href="signup.html" className={MENU_ACCENT + ' signup-header-link'}>Sign Up</Link>
              </>
            )}
          </div>
        </div>
      </aside>

      <div className="lg:hidden flex items-center justify-between py-3.5 px-5 bg-black/70 backdrop-blur-xl border-b border-white/5 sticky top-0 z-40">
        <Link href="index.html" className="flex items-center gap-2" aria-label="CineNova — home">
          <img src="/images/logo.png" alt="CineNova" className="h-7 w-7 object-contain flex-shrink-0" width="615" height="640" />
          <span className="text-base font-bold text-white">Cine<span className="text-orange-500">Nova</span></span>
        </Link>
        <div className="mobile-header-actions" id="mobile-topbar-account">
          {!hideHeaderSearch && !mobileSearchAtFilters && <LiveSearch className="mobile-header-search" />}
          {ownerAction && (
            <button type="button" className="owner-trigger mr-2 align-middle" onClick={ownerAction} aria-label="About the owner" aria-haspopup="dialog">
              <Icon name="user" className="w-4 h-4" />
            </button>
          )}
          {user
            ? <Link href="profile.html" className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs font-bold uppercase shadow-lg shadow-orange-500/30" aria-label="My Profile">{user.username.charAt(0)}</Link>
            : <Link href="signup.html" className="btn-ember signup-header-link px-4 py-1.5 rounded-full text-xs font-semibold">Sign Up</Link>}
        </div>
      </div>
      <nav className={'mobile-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-black/85 backdrop-blur-xl border-t border-white/10' + (user ? ' mobile-bottom-nav--with-profile' : '')} aria-label="Mobile navigation">
        {[
          { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
          { key: 'movies', label: 'Movies', href: 'movies.html', icon: 'film' },
          { key: 'series', label: 'Series', href: 'series.html', icon: 'tv' },
          { key: 'new-releases', label: 'New Releases', href: 'new-releases.html', icon: 'calendar' },
          { key: 'agasobanuye', label: 'Agasobanuye', href: 'agasobanuye.html', icon: 'film' },
        ].map((item) => {
          const active = activePage === item.key;
          return (
            <Link key={item.key} href={item.href} className={'mobile-bottom-nav__item' + (active ? ' is-active' : '')} aria-label={item.label} aria-current={active ? 'page' : undefined}>
              <Icon name={item.icon} className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {user && (
          <div id="mobile-bottombar-account" className="mobile-bottom-nav__account">
            <Link href="profile.html" className="mobile-bottom-nav__item" aria-label="My Profile">
              <span className="mobile-bottom-nav__avatar">{user.username.charAt(0)}</span>
              <span>Profile</span>
            </Link>
          </div>
        )}
      </nav>
    </>
  );
}
