import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import { useAuth } from '../lib/auth';
import { get } from '../lib/api';
import usePageMeta, { useBodyClass } from '../lib/usePageMeta';

const ICON_CLS = 'w-[1.125rem] h-[1.125rem]';
const ERR_CLS = 'mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200';

function SocialButtons() {
  return (
    <div className="auth-social-buttons">
      {['Google', 'Apple'].map((name) => (
        <button key={name} type="button" className="auth-social-btn" aria-label={`Continue with ${name}`}>
          <Icon name={name.toLowerCase()} className="w-4 h-4" />
          <span>Continue with {name}</span>
        </button>
      ))}
    </div>
  );
}

function AuthBackground() {
  const [frames, setFrames] = useState(['', '']);
  const [activeFrame, setActiveFrame] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;

    get('/api/catalog?type=trending&media=movie&window=week&limit=12')
      .then((response) => {
        const images = [...new Set((response.data?.items || [])
          .map((item) => item.backdrop_url || item.poster_url)
          .filter(Boolean))];
        if (!images.length) {
          console.warn('No movie images are available for the auth background.');
          return;
        }

        setFrames([images[0], '']);
        if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        let currentFrame = 0;
        let imageIndex = 1;
        let loading = false;
        let failedImages = 0;
        let nextImageUrl = '';
        const preloadNext = () => {
          if (loading || cancelled) return;
          loading = true;
          const image = new window.Image();
          image.onload = () => {
            loading = false;
            if (cancelled) return;
            failedImages = 0;
            nextImageUrl = images[imageIndex];
          };
          image.onerror = () => {
            loading = false;
            if (cancelled) return;
            failedImages += 1;
            imageIndex = (imageIndex + 1) % images.length;
            if (failedImages < images.length - 1) preloadNext();
            else console.warn('Movie images could not be loaded for the auth background.');
          };
          image.src = images[imageIndex];
        };
        const rotate = () => {
          if (!nextImageUrl) return;
          const nextFrame = 1 - currentFrame;
          const nextImage = nextImageUrl;
          nextImageUrl = '';
          setFrames((current) => {
            const next = [...current];
            next[nextFrame] = nextImage;
            return next;
          });
          setActiveFrame(nextFrame);
          currentFrame = nextFrame;
          imageIndex = (imageIndex + 1) % images.length;
          preloadNext();
        };
        preloadNext();
        timer = window.setInterval(rotate, 2000);
      })
      .catch((error) => {
        if (!cancelled) console.warn('Unable to load the movie auth background; using the site image instead.', error);
      });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="auth-background-slideshow" aria-hidden="true">
      {frames.map((url, index) => url && (
        <img key={index} src={url} alt="" className={index === activeFrame ? 'auth-background-slide is-active' : 'auth-background-slide'} />
      ))}
    </div>
  );
}

function AuthIntro({ signup }) {
  return (
    <section className="auth-intro" aria-labelledby="auth-intro-title">
      <div className="auth-intro-brand">
        <img src="/images/logo.png" alt="" width="615" height="640" />
        <div>
          <p>WELCOME TO</p>
          <h1 id="auth-intro-title">Cine<span>Nova</span></h1>
        </div>
      </div>
      <p className="auth-intro-description">
        {signup
          ? 'Create an account to save your favorites, build a personal watchlist, and find your next great story.'
          : 'Log in to pick up where you left off, keep your watchlist close, and discover stories you’ll love.'}
      </p>
      <Link href="index.html" className="auth-home-link">Back to Home</Link>
    </section>
  );
}

/** Already logged in? Skip straight past the form. */
function useRedirectIfAuthed() {
  const auth = useAuth(); const navigate = useNavigate();
  useEffect(() => { if (!auth.loading && auth.authenticated) navigate('/', { replace: true }); }, [auth.loading, auth.authenticated, navigate]);
}

export function Login() {
  usePageMeta('Log In — CineNova', 'Log in to your CineNova account.');
  useBodyClass('no-sidebar auth-page auth-login-page');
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
<<<<<<< HEAD
      <main id="main-content" className="auth-shell auth-layout">
        <AuthBackground />
        <AuthIntro signup={false} />
        <div className="auth-card-outer auth-login-card-outer">
          <div className="auth-panel-form">
            <div className="auth-form-card">
              <div className="auth-form-heading">
                <h2>Welcome</h2>
                <p>Log in to continue your CineNova journey</p>
              </div>
              <div role="alert" id="auth-error" className={ERR_CLS + (error ? '' : ' hidden')}>{error}</div>
              <form id="login-form" noValidate className="auth-form-stack" onSubmit={submit}>
                <div>
                  <label htmlFor="username" className="auth-visually-hidden-label">Username</label>
                  <div className="auth-input-wrap">
                    <input type="text" id="username" name="username" required autoComplete="username" className="auth-input" placeholder="Enter your username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
                    <span className="auth-input-icon"><Icon name="user" className={ICON_CLS} /></span>
                  </div>
                </div>
                <div>
                  <label htmlFor="password" className="auth-visually-hidden-label">Password</label>
                  <div className="auth-input-wrap">
                    <input type="password" id="password" name="password" required autoComplete="current-password" className="auth-input" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <span className="auth-input-icon"><Icon name="lock" className={ICON_CLS} /></span>
                  </div>
                </div>
                <div className="auth-form-options">
                  <label className="auth-checkbox-label"><input type="checkbox" name="remember" className="auth-check" /> Remember me</label>
                  <a href="#" onClick={(e) => e.preventDefault()}>Forgot password?</a>
                </div>
                <button type="submit" id="login-submit" className="auth-submit-btn" disabled={busy}>Log in <span><Icon name="chevron" className="w-4 h-4" /></span></button>
              </form>
              <div className="auth-divider">or</div>
              <SocialButtons />
              <p className="auth-switch-link">Don't have an account? <Link href="signup.html">Sign up</Link></p>
            </div>
=======
      <main id="main-content" className="auth-shell auth-login-shell">
        <header className="auth-login-header">
          <Link href="index.html" className="auth-login-wordmark" aria-label="CineNova — home">
            <img src="/images/logo.png" alt="" width="615" height="640" />
            <span><strong>CINE<span>NOVA</span></strong><small>STREAMING STUDIO</small></span>
          </Link>
          <Link href="/" className="auth-login-header-link">Discover your next favorite story <span aria-hidden="true">—</span></Link>
        </header>
        <section className="auth-login-card" aria-labelledby="login-heading">
          <div className="auth-login-emblem" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none">
              <path d="M20 32V19m0 3c-8 0-12-5-12-12 7 0 12 4 12 12Zm0-3c0-7 4-12 11-12 0 7-4 12-11 12Zm0 6c-5-1-8 1-9 5 5 1 8-1 9-5Zm0 0c5-1 8 1 9 5-5 1-8-1-9-5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
>>>>>>> 745bff610ffeac955ea9a5234ca43f8cb5868317
          </div>
          <h1 id="login-heading">Welcome</h1>
          <p className="auth-login-subtitle">Log in to continue your CineNova journey</p>
          <div role="alert" id="auth-error" className={ERR_CLS + ' auth-login-error' + (error ? '' : ' hidden')}>{error}</div>
          <form id="login-form" noValidate className="auth-login-form" onSubmit={submit}>
            <label className="auth-login-field">
              <span className="sr-only">Username or email address</span>
              <Icon name="mail" className="auth-login-field-icon" />
              <input type="text" id="username" name="username" required autoComplete="username" placeholder="Email or username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <label className="auth-login-field">
              <span className="sr-only">Password</span>
              <Icon name="lock" className="auth-login-field-icon" />
              <input type="password" id="password" name="password" required autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Icon name="eye" className="auth-login-eye" />
            </label>
            <div className="auth-login-options">
              <label><input type="checkbox" name="remember" /> <span>Remember me</span></label>
              <a href="#" onClick={(e) => e.preventDefault()}>Forgot password?</a>
            </div>
            <button type="submit" id="login-submit" className="auth-login-submit" disabled={busy}>Log In <Icon name="chevron" className="auth-login-submit-icon" /></button>
          </form>
          <div className="auth-login-divider"><span>OR</span></div>
          <div className="auth-login-socials">
            <button type="button" aria-label="Continue with Google"><Icon name="google" /> <span>Continue with Google</span></button>
            <button type="button" aria-label="Continue with Apple"><Icon name="apple" /> <span>Continue with Apple</span></button>
          </div>
          <p className="auth-login-signup">Don't have an account? <Link href="signup.html">Sign Up</Link></p>
        </section>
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
      <main id="main-content" className="auth-shell auth-layout">
        <AuthBackground />
        <AuthIntro signup />
        <div className="auth-card-outer auth-signup-card-outer">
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
                  <div className="auth-form-heading">
                    <h2>Create your account</h2>
                    <p>Sign up to start watching on CineNova</p>
                  </div>
                  <div role="alert" id="auth-error" className={ERR_CLS + (error ? '' : ' hidden')}>{error}</div>
                  <form id="signup-form" noValidate className="auth-form-stack auth-signup-stack" onSubmit={submit}>
                    {[['username', 'Username', 'text', 'username', 'Choose a username', 'user'], ['email', 'Email address', 'email', 'email', 'Enter your email', 'mail'],
                      ['password', 'Password', 'password', 'new-password', 'Create a password', 'lock'], ['confirm', 'Confirm password', 'password', 'new-password', 'Confirm your password', 'lock']].map(([key, label, type, ac, ph, icon]) => (
                      <div className="auth-signup-field" key={key}>
                        <label htmlFor={key === 'confirm' ? 'confirm_password' : key} className="block text-xs font-semibold text-gray-300 mb-1">{label}</label>
                        <div className="auth-input-wrap">
                          <input type={type} id={key === 'confirm' ? 'confirm_password' : key} name={key === 'confirm' ? 'confirm_password' : key} required autoComplete={ac} className="auth-input" placeholder={ph}
                            {...(key === 'username' ? { pattern: '[a-zA-Z0-9_]{3,20}' } : {})} {...(type === 'password' ? { minLength: 8 } : {})} value={f[key]} onChange={set(key)} />
                          <span className="auth-input-icon"><Icon name={icon} className={ICON_CLS} /></span>
                        </div>
                      </div>
                    ))}
                    <label className="auth-signup-terms flex items-start gap-2.5 text-xs text-gray-300 cursor-pointer select-none">
                      <input type="checkbox" name="agree_terms" required className="auth-check mt-0.5" checked={f.agree} onChange={set('agree')} />
                      <span>I agree to the <a href="#" onClick={(e) => e.preventDefault()} className="text-orange-400 font-semibold hover:underline">Terms of Service</a> and <a href="#" onClick={(e) => e.preventDefault()} className="text-orange-400 font-semibold hover:underline">Privacy Policy</a>.</span>
                    </label>
                    <button type="submit" id="signup-submit" className="auth-submit-btn auth-signup-submit" disabled={busy}>Sign up <span><Icon name="chevron" className="w-4 h-4" /></span></button>
                  </form>
                  <div className="auth-divider">or</div>
                  <SocialButtons />
                  <p className="auth-switch-link">Already have an account? <Link href="login.html">Log in</Link></p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
