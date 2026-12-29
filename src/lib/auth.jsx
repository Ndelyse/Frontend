import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { get, post, put, resetCsrf } from './api';
import { toRoute, useNavigate, useRouter } from './router';

const AuthCtx = createContext(null);
const GUEST = { loading: false, authenticated: false, user: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, authenticated: false, user: null });
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [notice, setNotice] = useState(null);
  const noticeTimer = useRef(null);
  const previousUnread = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const res = await get('/api/auth?action=me');
      const d = res.data || GUEST;
      setState({ loading: false, authenticated: !!d.authenticated, user: d.user || null });
      if (!d.authenticated || d.user?.role === 'admin') {
        setUnreadMessages(0);
        previousUnread.current = null;
      }
      return d;
    } catch { setState(GUEST); return GUEST; }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const notify = useCallback((message, type = 'success') => {
    setNotice({ message, type });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 4000);
  }, []);
  const dismissNotice = useCallback(() => {
    window.clearTimeout(noticeTimer.current);
    setNotice(null);
  }, []);
  const refreshUnread = useCallback(async () => {
    if (!state.authenticated || !state.user || state.user.role === 'admin') return 0;
    try {
      const response = await get('/api/messages?action=unread-count');
      const next = Math.max(0, Number(response.data?.unread_count) || 0);
      if (previousUnread.current !== null && next > previousUnread.current) {
        notify('You have a new reply from the admin.');
      }
      previousUnread.current = next;
      setUnreadMessages(next);
      return next;
    } catch (error) {
      console.warn('Could not check for new messages.', error);
      return null;
    }
  }, [state.authenticated, state.user, notify]);
  const markMessagesRead = useCallback(async () => {
    await post('/api/messages', { action: 'mark-read' });
    previousUnread.current = 0;
    setUnreadMessages(0);
  }, []);
  useEffect(() => {
    if (!state.authenticated || !state.user || state.user.role === 'admin') return undefined;
    refreshUnread();
    const timer = window.setInterval(refreshUnread, 15000);
    return () => window.clearInterval(timer);
  }, [state.authenticated, state.user?.id, state.user?.role, refreshUnread]);
  const announceSignIn = useCallback((user) => {
    const name = user?.name || user?.username || 'there';
    notify(`Welcome back, ${name}!`);
  }, [notify]);

  const api = useMemo(() => ({
    ...state,
    notice,
    unreadMessages,
    notify,
    dismissNotice,
    refreshUnread,
    markMessagesRead,
    refresh,
    async login(username, password, returnUrl) {
      const res = await post('/api/auth', { action: 'login', username, password, return_url: returnUrl || '' });
      await refresh();
      announceSignIn(res.data.user);
      return res;
    },
    async signup(username, email, password, confirm) {
      const res = await post('/api/auth', { action: 'signup', username, email, password, confirm_password: confirm });
      await refresh(); return res;
    },
    async loginWithGoogle(accessToken, { mode = 'login', returnUrl = '', acceptTerms = false } = {}) {
      const res = await post('/api/auth/google', {
        access_token: accessToken,
        mode,
        return_url: returnUrl,
        accept_terms: acceptTerms,
      });
      await refresh();
      announceSignIn(res.data.user);
      return res;
    },
    async logout() {
      const res = await post('/api/auth', { action: 'logout' });
      resetCsrf(); setState(GUEST); return res;
    },
    async updateProfile(fields) {
      const res = await post('/api/auth', { action: 'update_profile', ...fields });
      await refresh(); return res;
    },
    async saveAccountProfile(fields) {
      const res = await put('/api/auth/profile', fields);
      if (res.data?.user) setState({ loading: false, authenticated: true, user: res.data.user });
      return res;
    },
  }), [state, notice, unreadMessages, notify, dismissNotice, refreshUnread, markMessagesRead, refresh, announceSignIn]);

  return (
    <AuthCtx.Provider value={api}>
      {children}
      {notice && (
        <div className={`auth-success-toast${notice.type === 'error' ? ' is-error' : ''}`} role={notice.type === 'error' ? 'alert' : 'status'} aria-live="polite">
          <span className="auth-success-toast__icon" aria-hidden="true">{notice.type === 'error' ? '!' : '✓'}</span>
          <span>{notice.message}</span>
          <button type="button" className="auth-success-toast__close" aria-label="Dismiss notification" onClick={dismissNotice}>×</button>
        </div>
      )}
    </AuthCtx.Provider>
  );
}
export const useAuth = () => useContext(AuthCtx);
export const isAdminUser = (user) => !!user && (user.role === 'admin' || !!user.isAdmin);

/** Gate: redirect to login (or home for non-admins). Renders nothing until the check passes. */
export function useRequireAuth({ admin = false } = {}) {
  const auth = useAuth();
  const navigate = useNavigate();
  const { path } = useRouter();
  const adminUser = isAdminUser(auth.user);
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.authenticated) navigate('/login?return=' + encodeURIComponent(path.replace(/^\//, '') || 'index'), { replace: true });
    else if (admin && !adminUser) navigate('/', { replace: true });
  }, [auth.loading, auth.authenticated, auth.user, admin, adminUser, navigate, path]);
  return !auth.loading && auth.authenticated && (!admin || adminUser) ? auth.user : null;
}
export { toRoute };
