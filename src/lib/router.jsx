import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/** Map legacy page links ("movies.html", "admin/dashboard.html", "watch.html?id=1") to app routes. */
export function toRoute(href) {
  if (!href || /^(https?:)?\/\//i.test(href) || href.startsWith('mailto:') || href.startsWith('#')) return href;
  let h = href.replace(/^\.?\/?(frontend\/pages\/)?/, '').replace(/^\.\.\//, '');
  const [pathAndQuery, hash = ''] = h.split('#');
  const [p, q = ''] = pathAndQuery.split('?');
  let route = '/' + p.replace(/\.html$/, '').replace(/^\/+/, '');
  if (route === '/index') route = '/';
  return route + (q ? '?' + q : '') + (hash ? '#' + hash : '');
}

const RouterCtx = createContext(null);

export function Router({ children }) {
  const [loc, setLoc] = useState(() => ({ path: window.location.pathname, search: window.location.search }));
  useEffect(() => {
    const onPop = () => setLoc({ path: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((to, { replace = false } = {}) => {
    const dest = toRoute(to);
    if (/^(https?:)?\/\//i.test(dest)) { window.location.href = dest; return; }
    window.history[replace ? 'replaceState' : 'pushState'](null, '', dest);
    const u = new URL(dest, window.location.origin);
    setLoc({ path: u.pathname, search: u.search });
    if (!u.hash) window.scrollTo(0, 0);
  }, []);
  const value = useMemo(() => ({ ...loc, navigate }), [loc, navigate]);
  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

export const useRouter = () => useContext(RouterCtx);
export const useNavigate = () => useContext(RouterCtx).navigate;
export function useSearchParams() {
  const { search } = useContext(RouterCtx);
  return useMemo(() => new URLSearchParams(search), [search]);
}

/** Drop-in <a> that navigates client-side and understands legacy ".html" hrefs. */
export function Link({ href, onClick, children, ...rest }) {
  const { navigate } = useContext(RouterCtx);
  const to = toRoute(href);
  const handle = (e) => {
    if (onClick) onClick(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (rest.target && rest.target !== '_self') return;
    if (!to || to === '#' || to.startsWith('#') || /^(https?:)?\/\//i.test(to) || to.startsWith('mailto:')) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={handle} {...rest}>{children}</a>;
}
