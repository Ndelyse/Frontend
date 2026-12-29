import { useEffect } from 'react';
import { Router, useRouter, Link } from './lib/router';
import { AuthProvider } from './lib/auth';
import { trackVisit } from './lib/api';
import Home from './pages/Home';
import Browse, { MOVIES_CFG, SERIES_CFG, NEW_RELEASES_CFG } from './pages/Browse';
import Chine from './pages/Chine';
import Agasobanuye from './pages/Agasobanuye';
import Watch from './pages/Watch';
import Upcoming from './pages/Upcoming';
import Profile from './pages/Profile';
import OwnerShowcase from './components/OwnerShowcase';
import { Login, Signup } from './pages/AuthPages';
import Dashboard from './admin/Dashboard';
import AdminMessages from './admin/AdminMessages';
import Movies from './admin/Movies';
import OwnerProfile from './admin/OwnerProfile';
import { Categories, Countries } from './admin/Lists';
import { Users, Upload, Analytics, Visitors, Settings, System } from './admin/Misc';

const ROUTES = {
  '/': Home,
  '/movies': () => <Browse cfg={MOVIES_CFG} />,
  '/series': () => <Browse cfg={SERIES_CFG} />,
  '/new-releases': () => <Browse cfg={NEW_RELEASES_CFG} />,
  '/upcoming': Upcoming,
  '/agasobanuye': Agasobanuye,
  '/chine': Chine, '/watch': Watch, '/login': Login, '/signup': Signup, '/profile': Profile,
  '/admin': Dashboard, '/admin/dashboard': Dashboard, '/admin/movies': Movies, '/admin/categories': Categories,
  '/admin/countries': Countries, '/admin/upload': Upload, '/admin/users': Users, '/admin/messages': AdminMessages, '/admin/analytics': Analytics,
  '/admin/visitors': Visitors, '/admin/settings': Settings, '/admin/owner-profile': OwnerProfile, '/admin/system': System,
};

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center text-gray-400 gap-4 px-4">
      <h1 className="text-3xl font-extrabold text-white">Page not found</h1>
      <Link href="index.html" className="btn-ember px-6 py-2.5 rounded-full text-sm font-semibold">Back to Home</Link>
    </div>
  );
}

/** Page-wide behaviours that used to live in common.js: visit beacon + smooth in-page anchors. */
function Globals() {
  const { path } = useRouter();
  useEffect(() => { trackVisit(path); window.scrollTo(0, 0); }, [path]);
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (id === '#') return;
      let target = null;
      try { target = document.querySelector(id); } catch { /* invalid selector */ }
      if (target) {
        e.preventDefault();
        window.scrollTo({ top: target.getBoundingClientRect().top + window.pageYOffset - 24, behavior: 'smooth' });
        if (history.pushState) history.pushState(null, null, id);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  return path.startsWith('/admin') ? null : <OwnerShowcase />;
}

function Routes() {
  const { path } = useRouter();
  // Accept legacy URLs such as /movies.html or /frontend/pages/movies.html
  const clean = path.replace(/^\/frontend\/pages/, '').replace(/\.html$/, '').replace(/\/index$/, '').replace(/\/+$/, '') || '/';
  const Page = ROUTES[clean] || NotFound;
  return <Page />;
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Globals />
        <Routes />
      </AuthProvider>
    </Router>
  );
}
