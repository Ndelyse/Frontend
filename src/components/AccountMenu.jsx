import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { useAuth } from '../lib/auth';
import AccountModals from './AccountModals';
import UserAvatar from './UserAvatar';

const MENU_LINK = 'cn-account-menu__link';

export default function AccountMenu({ className = '', guestLinks = false }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const user = auth.authenticated ? auth.user : null;
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const displayName = user?.name || user?.username || 'Account';
  const menuId = useId();
  const [activeModal, setActiveModal] = useState(null);
  const closeModal = useCallback(() => setActiveModal(null), []);

  useEffect(() => {
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('click', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  if (auth.loading) return <div className={`cn-account-menu ${className}`} aria-hidden="true" />;

  const logout = async () => {
    await auth.logout();
    setOpen(false);
    navigate('/');
  };

  if (!user && guestLinks) {
    return (
      <div className={`cn-account-menu cn-account-menu--guest ${className}`}>
        <Link href="signup.html" className="home-welcome-signup">Sign Up</Link>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={`cn-account-menu ${className}`}>
      <button
        ref={triggerRef}
        id={`profile-toggle-${menuId}`}
        type="button"
        className="cn-account-menu__trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={`profile-dropdown-${menuId}`}
        onClick={() => setOpen((value) => !value)}
      >
        {user ? <UserAvatar user={user} size={32} className="cn-account-menu__avatar" /> : (
          <span className="cn-account-menu__avatar"><Icon name="user" className="w-4 h-4" /></span>
        )}
        <span className="cn-account-menu__name">{user ? displayName : 'Account'}</span>
        <Icon name="chevron-down" className="cn-account-menu__chevron" />
      </button>
      <div
        id={`profile-dropdown-${menuId}`}
        className={`cn-account-menu__dropdown${open ? ' is-open' : ''}`}
        role="menu"
        aria-hidden={!open}
      >
        {user ? (
          <>
            <button type="button" className={MENU_LINK} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); setActiveModal('profile'); }}>View Profile</button>
            <button type="button" className={`${MENU_LINK} cn-account-menu__messages`} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); setActiveModal('messages'); }}>
              <span>Messages</span>{auth.unreadMessages > 0 && <span className="cn-account-unread-badge" aria-label={`${auth.unreadMessages} unread messages`}>{auth.unreadMessages > 99 ? '99+' : auth.unreadMessages}</span>}
            </button>
            <button type="button" className={MENU_LINK} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); setActiveModal('settings'); }}>Settings</button>
            <button type="button" className={`${MENU_LINK} is-logout`} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => { setOpen(false); setActiveModal('logout'); }}>Logout</button>
          </>
        ) : (
          <>
            <Link href="login.html" className={MENU_LINK} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Log in</Link>
            <Link href="signup.html" className={MENU_LINK} role="menuitem" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Sign up</Link>
          </>
        )}
      </div>
      {user && <AccountModals modal={activeModal} onClose={closeModal} returnFocusRef={triggerRef} />}
    </div>
  );
}
