import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import Icon from '../lib/Icon';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import { useAuth } from '../lib/auth';
import usePageMeta, { useBodyClass } from '../lib/usePageMeta';
import CinematicBackground from '../components/CinematicBackground';
import { GOOGLE_OAUTH_CONFIGURED } from '../lib/googleOAuth';

const ICON_CLS = 'w-[1.125rem] h-[1.125rem]';
const ERR_CLS = 'mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200';

function SocialButtons({ onGoogleCredential, onGoogleError, signup = false, disabled = false }) {
  const googleButtonRef = useRef(null);
  const [googleButtonWidth, setGoogleButtonWidth] = useState(0);
  const googleLabel = signup ? 'Sign up with Google' : 'Continue with Google';

  useLayoutEffect(() => {
    const container = googleButtonRef.current;
    if (!container || !GOOGLE_OAUTH_CONFIGURED) return undefined;

    const updateWidth = () => {
      const width = container.clientWidth;
      setGoogleButtonWidth((current) => current === width ? current : width);
    };
    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="auth-social-buttons">
      {GOOGLE_OAUTH_CONFIGURED ? (
        <div ref={googleButtonRef} className={`auth-google-login${disabled ? ' is-disabled' : ''}`} aria-disabled={disabled}>
          {googleButtonWidth > 0 && (
            <GoogleLogin
              onSuccess={(response) => response.credential ? onGoogleCredential(response.credential) : onGoogleError()}
              onError={onGoogleError}
              text={signup ? 'signup_with' : 'continue_with'}
              theme="filled_black"
              shape="pill"
              size="large"
              logo_alignment="left"
              width={googleButtonWidth}
              containerProps={{ className: 'auth-google-login__button' }}
            />
          )}
        </div>
      ) : (
        <button type="button" className="auth-social-btn" disabled aria-label={googleLabel} title="Set VITE_GOOGLE_CLIENT_ID to a valid Google OAuth client ID.">
          <Icon name="google" className="w-4 h-4" />
          <span>{googleLabel}</span>
        </button>
      )}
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
  useEffect(() => {
    if (!auth.loading && auth.authenticated) {
      navigate('/', { replace: true });
    }
  }, [auth.loading, auth.authenticated, auth.user, navigate]);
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
      navigate('index.html');
    } catch (err) { setBusy(false); setError(err.message || 'Incorrect username or password.'); }
  };
  const continueWithGoogle = async (credential) => {
    setError(''); setBusy(true);
    try {
      const res = await auth.loginWithGoogle(credential, returnUrl);
      navigate('index.html');
    } catch (err) { setBusy(false); setError(err.message || 'Google sign-in failed. Please try again.'); }
  };
  const googleError = () => { setBusy(false); setError('Google sign-in could not be completed. Please try again.'); };

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <main id="main-content" className="auth-shell auth-layout">
        <CinematicBackground />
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
                <button type="submit" id="login-submit" className="auth-submit-btn" disabled={busy}>Log in</button>
              </form>
              <div className="auth-divider">or</div>
              <SocialButtons onGoogleCredential={continueWithGoogle} onGoogleError={googleError} disabled={busy} />
              <p className="auth-switch-link">Don't have an account? <Link href="signup.html">Sign up</Link></p>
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
  const continueWithGoogle = async (credential) => {
    setError(''); setBusy(true);
    try {
      const res = await auth.loginWithGoogle(credential, '', f.agree);
      navigate('index.html');
    } catch (err) { setBusy(false); setError(err.message || 'Google sign-in failed. Please try again.'); }
  };
  const googleError = () => { setBusy(false); setError('Google sign-in could not be completed. Please try again.'); };

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <main id="main-content" className="auth-shell auth-layout">
        <CinematicBackground />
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
                    <button type="submit" id="signup-submit" className="auth-submit-btn auth-signup-submit" disabled={busy}>Sign up</button>
                  </form>
                  <div className="auth-divider">or</div>
                  <SocialButtons onGoogleCredential={continueWithGoogle} onGoogleError={googleError} signup disabled={busy} />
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
