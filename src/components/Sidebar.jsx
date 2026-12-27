import { useState } from 'react';
import Icon from '../lib/Icon';
import { Link } from '../lib/router';
import LiveSearch from './LiveSearch';
import AccountMenu from './AccountMenu';

const NAV_ITEMS = [
  { key: 'home', label: 'Home', href: 'index.html', icon: 'home' },
  { key: 'movies', label: 'Movies', href: 'movies.html', icon: 'film' },
  { key: 'series', label: 'Series', href: 'series.html', icon: 'tv' },
  { key: 'new-releases', label: 'New Releases', href: 'new-releases.html', icon: 'calendar' },
  { key: 'agasobanuye', label: 'Agasobanuye', href: 'agasobanuye.html', icon: 'film' },
];
/**
 * Primary navigation with responsive links and shared live movie search.
 */
export default function Sidebar({ activePage = 'home', ownerAction, mobileSearchAtFilters = false, hideHeaderSearch = false }) {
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
          <AccountMenu className="cn-top-nav-account-menu" />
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
          <AccountMenu className="cn-mobile-account-menu" />
        </div>
      </div>
      <nav className="mobile-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-black/85 backdrop-blur-xl border-t border-white/10" aria-label="Mobile navigation">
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
      </nav>
    </>
  );
}
