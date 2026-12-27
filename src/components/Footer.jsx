import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { Link } from '../lib/router';
import { useAuth } from '../lib/auth';
import { get, post } from '../lib/api';

const SOCIALS = ['twitter', 'github', 'youtube', 'linkedin'];
const LINK = 'text-gray-400 hover:text-orange-400 transition-colors';
const fmtDate = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };

function Updates({ updates }) {
  if (updates === null) return <p className="text-gray-500 text-xs">Loading updates…</p>;
  if (updates === false) return <p className="text-gray-500 text-xs">Updates are temporarily unavailable.</p>;
  if (!updates.length) return <p className="text-gray-500 text-xs leading-relaxed">No movie updates yet. Check back soon.</p>;
  return updates.slice(0, 3).map((u) => (
    <div className="cn-footer-update-item" id={`cn-footer-update-${u.id}`} key={u.id}>
      <span className="cn-footer-update-icon"><Icon name="alert" className="w-3.5 h-3.5" /></span>
      <div className="min-w-0">
        <p className="cn-footer-update-message">{u.message || 'New update from CineNova.'}</p>
        {u.movie_title && <p className="cn-footer-update-title">{u.movie_title}</p>}
        <p className="cn-footer-update-date">{fmtDate(u.created_at)}</p>
      </div>
    </div>
  ));
}

export default function Footer() {
  const auth = useAuth();
  const [updates, setUpdates] = useState(null);
  const [email, setEmail] = useState('');
  const [nlStatus, setNlStatus] = useState({ text: '', cls: '' });
  const [nlBusy, setNlBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [upStatus, setUpStatus] = useState({ text: '', cls: '' });
  const [upBusy, setUpBusy] = useState(false);

  const loadUpdates = () => get('/api/updates?limit=5').then((r) => setUpdates((r.data && r.data.updates) || [])).catch(() => setUpdates(false));
  useEffect(() => { loadUpdates(); }, []);
  useEffect(() => { if (auth.authenticated && auth.user && auth.user.email) setEmail((cur) => cur || auth.user.email); }, [auth.authenticated, auth.user]);

  const subscribe = async (e) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) { setNlStatus({ text: 'Enter your email first.', cls: 'is-error' }); return; }
    setNlBusy(true); setNlStatus({ text: 'Saving…', cls: '' });
    try {
      const res = await post('/api/newsletter', { email: value, website: '' });
      setNlStatus({ text: res.message || 'You are subscribed ✓', cls: 'is-success' });
    } catch (err) { setNlStatus({ text: err.message || 'Could not subscribe. Please try again.', cls: 'is-error' }); }
    setNlBusy(false);
  };

  const publish = async (e) => {
    e.preventDefault();
    const message = msg.trim();
    if (!message) { setUpStatus({ text: 'Write an update first.', cls: 'is-error' }); return; }
    setUpBusy(true); setUpStatus({ text: 'Publishing & emailing subscribers…', cls: '' });
    try {
      const res = await post('/api/updates', { message });
      setMsg('');
      const d = res.data && res.data.update && res.data.update.delivery;
      const text = d && d.recipients > 0
        ? (d.failed > 0 ? `Published • ${d.sent} email(s) sent • ${d.failed} failed` : `Published • emailed ${d.sent} subscriber(s) ✓`)
        : 'Published • no email subscribers yet';
      setUpStatus({ text, cls: 'is-success' });
      await loadUpdates();
    } catch (err) { setUpStatus({ text: err.message, cls: 'is-error' }); }
    setUpBusy(false);
  };

  const isAdmin = auth.authenticated && auth.user && auth.user.role === 'admin';

  return (
    <footer className="bg-black/80 backdrop-blur-xl border-t border-orange-500/10 pt-12 pb-24 lg:pb-6">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <img src="/images/logo.png" alt="CineNova" className="h-8 w-8 object-contain flex-shrink-0" width="615" height="640" />
              <span className="text-xl font-bold text-white">Cine<span className="text-orange-500">Nova</span></span>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">Stream the future of entertainment. Unlimited movies, TV shows, and more.</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-3">Navigation</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="index.html" className={LINK}>Home</Link></li>
              <li><Link href="movies.html" className={LINK}>Movies</Link></li>
              <li><Link href="series.html" className={LINK}>Series</Link></li>
              <li><Link href="new-releases.html" className={LINK}>New Releases</Link></li>
              <li><Link href="chine.html" className={LINK}>Chine</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-3">Legal</h4>
            <ul className="space-y-2 text-sm">
              {['Terms of Service', 'Privacy Policy', 'Cookie Policy', 'Help Center'].map((l) => (
                <li key={l}><a href="#" onClick={(e) => e.preventDefault()} className={LINK}>{l}</a></li>
              ))}
            </ul>
          </div>
          <div className="text-left">
            <h4 className="text-white font-semibold mb-3 flex items-center gap-2"><span className="text-orange-500"><Icon name="alert" className="w-4 h-4" /></span>Connect</h4>
            <div className="flex gap-3 mb-4">
              {SOCIALS.map((n) => (
                <a key={n} href="#" onClick={(e) => e.preventDefault()} aria-label={n.charAt(0).toUpperCase() + n.slice(1)}
                  className="w-10 h-10 bg-white/5 border border-white/10 rounded-full flex items-center justify-center text-gray-400 hover:bg-orange-500 hover:border-orange-500 hover:text-white transition-all duration-300 hover:scale-110">
                  <Icon name={n} className="w-5 h-5" />
                </a>
              ))}
            </div>
            <div className="cn-footer-newsletter">
              <div className="cn-footer-newsletter-title"><span className="cn-footer-newsletter-icon"><Icon name="mail" className="w-4 h-4" /></span><span>Stay Updated</span></div>
              <p className="cn-footer-newsletter-copy">Get the latest movie news and updates.</p>
              <form id="cn-newsletter-form" className="cn-footer-newsletter-form" noValidate onSubmit={subscribe}>
                <div className="cn-footer-newsletter-input-wrap">
                  <input type="email" id="cn-newsletter-email" name="email" autoComplete="email" maxLength={190} required placeholder="Enter your email…" aria-label="Email address for movie updates" value={email} onChange={(e) => setEmail(e.target.value)} />
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="cn-footer-honeypot" />
                </div>
                <button type="submit" id="cn-newsletter-button" disabled={nlBusy}><span><Icon name="mail" className="w-3.5 h-3.5" /></span><span>Subscribe</span></button>
              </form>
              <span className={'cn-footer-newsletter-status ' + nlStatus.cls} aria-live="polite">{nlStatus.text}</span>
            </div>
            <div className="cn-footer-updates-wrap">
              <div className="flex items-center justify-between gap-3 mb-2"><p className="cn-footer-updates-heading">Latest Movie Updates</p><span className="cn-footer-live-dot" aria-label="Live updates"></span></div>
              <div id="cn-footer-updates" className="space-y-2"><Updates updates={updates} /></div>
            </div>
            {isAdmin && (
              <div id="cn-admin-update-composer" className="cn-footer-admin-composer mt-4">
                <div className="flex items-center gap-2 mb-2"><span className="text-orange-400"><Icon name="mail" className="w-4 h-4" /></span><p className="text-white text-xs font-semibold">Admin • Send New Movie Update</p></div>
                <form className="flex flex-col gap-2" onSubmit={publish}>
                  <textarea maxLength={300} rows={2} placeholder="e.g. New movie added: The Last Voyage…" aria-label="New movie update" className="cn-footer-update-input" value={msg} onChange={(e) => setMsg(e.target.value)} />
                  <div className="flex items-center gap-2">
                    <button type="submit" className="cn-footer-update-button" disabled={upBusy}><span><Icon name="mail" className="w-3.5 h-3.5" /></span><span>Send Update</span></button>
                    <span className={'cn-footer-update-status ' + upStatus.cls} aria-live="polite">{upStatus.text}</span>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-white/5 pt-6 text-center">
          <p className="text-gray-500 text-xs sm:text-sm">&copy; {new Date().getFullYear()} <span className="text-orange-400 font-medium">CineNova</span>. All rights reserved. Built with <span className="text-orange-400">&hearts;</span> by Ndayambaje Elyse.</p>
        </div>
      </div>
    </footer>
  );
}
