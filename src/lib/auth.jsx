import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post, resetCsrf } from './api';
import { toRoute, useNavigate, useRouter } from './router';

const AuthCtx = createContext(null);
const GUEST = { loading: false, authenticated: false, user: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, authenticated: false, user: null });

  const refresh = useCallback(async () => {
    try {
      const res = await get('/api/auth?action=me');
      const d = res.data || GUEST;
      setState({ loading: false, authenticated: !!d.authenticated, user: d.user || null });
      return d;
    } catch { setState(GUEST); return GUEST; }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const api = useMemo(() => ({
    ...state,
    refresh,
    async login(username, password, returnUrl) {
      const res = await post('/api/auth', { action: 'login', username, password, return_url: returnUrl || '' });
      await refresh(); return res;
    },
    async signup(username, email, password, confirm) {
      const res = await post('/api/auth', { action: 'signup', username, email, password, confirm_password: confirm });
      await refresh(); return res;
    },
    async logout() {
      const res = await post('/api/auth', { action: 'logout' });
      resetCsrf(); setState(GUEST); return res;
    },
    async updateProfile(fields) {
      const res = await post('/api/auth', { action: 'update_profile', ...fields });
      await refresh(); return res;
    },
  }), [state, refresh]);

  return <AuthCtx.Provider value={api}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/** Gate: redirect to login (or home for non-admins). Renders nothing until the check passes. */
export function useRequireAuth({ admin = false } = {}) {
  const auth = useAuth();
  const navigate = useNavigate();
  const { path } = useRouter();
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.authenticated) navigate('/login?return=' + encodeURIComponent(path.replace(/^\//, '') || 'index'), { replace: true });
    else if (admin && auth.user.role !== 'admin') navigate('/', { replace: true });
  }, [auth.loading, auth.authenticated, auth.user, admin, navigate, path]);
  return !auth.loading && auth.authenticated && (!admin || auth.user.role === 'admin') ? auth.user : null;
}
export { toRoute };
