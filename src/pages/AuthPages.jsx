import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import { useAuth } from '../lib/auth';
import { get } from '../lib/api';
import usePageMeta, { useBodyClass } from '../lib/usePageMeta';
import { isPosterResolutionSufficient } from '../lib/catalog';

const ICON_CLS = 'w-[1.125rem] h-[1.125rem]';
const ERR_CLS = 'mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200';
const FEATURES = [
  { icon: 'play', title: 'Unlimited Entertainment', desc: 'Watch anywhere, anytime.' },
  { icon: 'star', title: 'Personalized Experience', desc: "Get recommendations you'll love." },
  { icon: 'shield', title: 'Secure & Private', desc: 'Your data is always protected.' },
];

/** Three drifting columns of trending posters behind the brand panel. */
function PosterMarquee() {
  const [cols, setCols] = useState(null);
  useEffect(() => {
    get('/api/catalog?type=trending&media=movie&limit=18').then((res) => {
      const posters = ((res.data && res.data.items) || []).map((i) => i.poster_url).filter(Boolean);
      if (!posters.length) return;
      const c = [[], [], []];
      for (let i = 0; i < 18; i++) c[i % 3].push(posters[i % posters.length]);
      setCols(c);
    }).catch(() => {});
  }, []);
  return (
    <div className="auth-poster-marquee hidden lg:flex" id="poster-marquee" aria-hidden="true">
      {cols && cols.map((col, i) => (
        <div key={i} className={'auth-poster-col ' + (i === 1 ? 'auth-poster-col--down' : 'auth-poster-col--slow')}>
          {col.concat(col).map((src, k) => <div className="auth-poster-card" key={k}><img src={src} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) event.currentTarget.style.visibility = 'hidden'; }} loading="lazy" /></div>)}
        </div>
      ))}
    </div>
  );
}

function SocialButtons() {
  return (
    <div className="grid grid-cols-3 gap-3">
      {[['Google', 'google'], ['Apple', 'apple'], ['Facebook', 'facebook']].map(([n, i]) => (
        <button key={n} type="button" className="auth-social-btn" aria-label={`Continue with ${n}`}><Icon name={i} className="w-5 h-5" /></button>
      ))}
    </div>
  );
}

function Brand({ eyebrow, children, lead, features }) {
  return (
    <div className="auth-panel-brand">
      <PosterMarquee />
      <div className="auth-poster-overlay"></div>
      <div className="auth-panel-content">
        <Link href="index.html" className="flex items-center gap-2" aria-label="CineNova — home">
          <img src="/images/logo.png" alt="CineNova" className="h-8 w-8 object-contain flex-shrink-0" width="615" height="640" />
          <span className="text-base font-bold text-white tracking-tight">Cine<span className="text-orange-500">Nova</span></span>
        </Link>
        <div className={lead}>
          <p className="auth-eyebrow" id="auth-eyebrow"><Icon name="sparkle" className="w-3.5 h-3.5" /> {eyebrow}</p>
          {children}
        </div>
        {features && (
          <div className="hidden sm:block mt-6 lg:mt-8 space-y-3" id="auth-features">
            {FEATURES.map((f) => (
              <div className="auth-feature-row" key={f.title}>
                <span className="auth-feature-icon"><Icon name={f.icon} className={ICON_CLS} /></span>
                <div><p className="text-sm font-bold text-white">{f.title}</p><p className="text-xs text-gray-400 mt-0.5">{f.desc}</p></div>
              </div>
            ))}
          </div>
        )}
        <p className="hidden sm:block text-[11px] text-gray-500 mt-auto pt-6" id="auth-copyright">&copy; {new Date().getFullYear()} CineNova. All rights reserved.<br />Watch more. Discover more.</p>
      </div>
    </div>
  );
}

/** Already logged in? Skip straight past the form. */
function useRedirectIfAuthed() {
  const auth = useAuth(); const navigate = useNavigate();
  useEffect(() => { if (!auth.loading && auth.authenticated) navigate('/', { replace: true }); }, [auth.loading, auth.authenticated, navigate]);
}

export function Login() {
  usePageMeta('Log In — CineNova', 'Log in to your CineNova account.');
  useBodyClass('no-sidebar auth-page');
  useRedirectIfAuthed();
  const auth = useAuth(); const navigate = useNavigate();
  const returnUrl = useSearchParams().get('return') || '';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await auth.login(username.trim(), password, returnUrl);
      const d = res.data;
      navigate(d.return_url ? d.return_url : d.user.role === 'admin' ? 'admin/dashboard.html' : 'index.html');
    } catch (err) { setBusy(false); setError(err.message || 'Incorrect username or password.'); }
  };

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <main id="main-content" className="auth-shell">
        <div className="auth-card-outer">
          <Brand eyebrow="Welcome" lead="mt-4 sm:mt-8 lg:mt-10">
            <h1 className="mt-1.5 text-xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight">Welcome<br /><span className="text-orange-500">Back</span></h1>
            <p className="hidden sm:block mt-3 text-sm text-gray-400 leading-relaxed max-w-xs">Login to continue watching amazing movies and series.</p>
          </Brand>
          <div className="auth-panel-form">
            <div className="auth-form-card">
              <h2 className="text-xl sm:text-2xl font-bold text-white">Login</h2>
              <p className="hidden sm:block mt-1 text-sm text-gray-400">Welcome back! Please login to your account.</p>
              <div role="alert" id="auth-error" className={ERR_CLS + (error ? '' : ' hidden')}>{error}</div>
              <form id="login-form" noValidate className="mt-3 sm:mt-5 space-y-2.5 sm:space-y-3.5" onSubmit={submit}>
                <div>
                  <label htmlFor="username" className="block text-xs font-semibold text-gray-300 mb-1">Username</label>
                  <div className="auth-input-wrap">
                    <input type="text" id="username" name="username" required autoComplete="username" className="auth-input" placeholder="Enter your username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
                    <span className="auth-input-icon"><Icon name="user" className={ICON_CLS} /></span>
                  </div>
                </div>
                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-gray-300 mb-1">Password</label>
                  <div className="auth-input-wrap">
                    <input type="password" id="password" name="password" required autoComplete="current-password" className="auth-input" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <span className="auth-input-icon"><Icon name="lock" className={ICON_CLS} /></span>
                  </div>
                  <div className="text-right mt-1.5"><a href="#" onClick={(e) => e.preventDefault()} className="text-xs font-semibold text-orange-400 hover:text-orange-300 transition-colors">Forgot password?</a></div>
                </div>
                <label className="flex items-center gap-2.5 text-sm text-gray-300 cursor-pointer select-none"><input type="checkbox" name="remember" className="auth-check" /> Remember me</label>
                <button type="submit" id="login-submit" className="auth-submit-btn" disabled={busy}>Login <span><Icon name="chevron" className="w-4 h-4" /></span></button>
              </form>
              <div className="auth-divider my-3 sm:my-5">or continue with</div>
              <SocialButtons />
              <p className="text-center text-sm text-gray-400 mt-3 sm:mt-5">Don't have an account? <Link href="signup.html" className="text-orange-400 font-semibold hover:underline">Sign up</Link></p>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export function Signup() {
  usePageMeta('Sign Up — CineNova', 'Create your free CineNova account.');
  useBodyClass('no-sidebar auth-page');
  const auth = useAuth(); const navigate = useNavigate();
  const [done, setDone] = useState(false);
  // Skip the form if already signed in — but not right after signing up (the success card is shown instead).
  useEffect(() => { if (!done && !auth.loading && auth.authenticated) navigate('/', { replace: true }); }, [done, auth.loading, auth.authenticated, navigate]);
  const [f, setF] = useState({ username: '', email: '', password: '', confirm: '', agree: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (!f.agree) { setError('Please agree to the Terms of Service and Privacy Policy.'); return; }
    if (f.password !== f.confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try { setDone(true); await auth.signup(f.username.trim(), f.email.trim(), f.password, f.confirm); }
    catch (err) { setDone(false); setBusy(false); setError(err.message || 'Something went wrong. Please try again.'); }
  };

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <main id="main-content" className="auth-shell">
        <div className="auth-card-outer">
          <Brand eyebrow="Join Us Today" lead="mt-3 sm:mt-6 lg:mt-8" features>
            <h1 className="mt-1.5 text-xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight">Create your<br /><span className="text-orange-500">Account</span></h1>
            <p className="hidden sm:block mt-3 text-sm text-gray-400 leading-relaxed max-w-xs">Sign up and explore thousands of movies and series.</p>
          </Brand>
          <div className="auth-panel-form">
            <div className="auth-form-card">
              {done && (
                <div id="signup-success" className="text-center py-6">
                  <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-orange-500/15 flex items-center justify-center"><Icon name="check" className="w-6 h-6 text-orange-400" /></div>
                  <h2 className="text-lg font-semibold text-white mb-2">Welcome to CineNova!</h2>
                  <p className="text-sm text-gray-400 leading-relaxed">Your account was created and you're signed in.</p>
                  <Link href="index.html" className="auth-submit-btn inline-flex mt-6">Start Watching</Link>
                </div>
              )}
              {!done && (
                <div id="signup-form-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold text-white">Sign up</h2>
                  <p className="hidden sm:block mt-1 text-sm text-gray-400">Create your account to get started.</p>
                  <div role="alert" id="auth-error" className={ERR_CLS + (error ? '' : ' hidden')}>{error}</div>
                  <form id="signup-form" noValidate className="mt-3 sm:mt-4 space-y-2.5 sm:space-y-3" onSubmit={submit}>
                    {[['username', 'Username', 'text', 'username', 'Choose a username', 'user'], ['email', 'Email address', 'email', 'email', 'Enter your email', 'mail'],
                      ['password', 'Password', 'password', 'new-password', 'Create a password', 'lock'], ['confirm', 'Confirm password', 'password', 'new-password', 'Confirm your password', 'lock']].map(([key, label, type, ac, ph, icon]) => (
                      <div key={key}>
                        <label htmlFor={key === 'confirm' ? 'confirm_password' : key} className="block text-xs font-semibold text-gray-300 mb-1">{label}</label>
                        <div className="auth-input-wrap">
                          <input type={type} id={key === 'confirm' ? 'confirm_password' : key} name={key === 'confirm' ? 'confirm_password' : key} required autoComplete={ac} className="auth-input" placeholder={ph}
                            {...(key === 'username' ? { pattern: '[a-zA-Z0-9_]{3,20}' } : {})} {...(type === 'password' ? { minLength: 8 } : {})} value={f[key]} onChange={set(key)} />
                          <span className="auth-input-icon"><Icon name={icon} className={ICON_CLS} /></span>
                        </div>
                      </div>
                    ))}
                    <label className="flex items-start gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
                      <input type="checkbox" name="agree_terms" required className="auth-check mt-0.5" checked={f.agree} onChange={set('agree')} />
                      <span>I agree to the <a href="#" onClick={(e) => e.preventDefault()} className="text-orange-400 font-semibold hover:underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="text-orange-400 font-semibold hover:underline">Privacy Policy</a>.</span>
                    </label>
                    <button type="submit" id="signup-submit" className="auth-submit-btn" disabled={busy}>Sign up <span><Icon name="chevron" className="w-4 h-4" /></span></button>
                  </form>
                  <div className="auth-divider my-3 sm:my-4">or continue with</div>
                  <SocialButtons />
                  <p className="text-center text-sm text-gray-400 mt-3 sm:mt-4">Already have an account? <Link href="login.html" className="text-orange-400 font-semibold hover:underline">Login</Link></p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
