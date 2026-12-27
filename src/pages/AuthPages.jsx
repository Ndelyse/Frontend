import { useEffect, useState } from 'react';
import { useGoogleLogin } from '@react-oauth/google';
import Icon from '../lib/Icon';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import { isAdminUser, useAuth } from '../lib/auth';
import usePageMeta, { useBodyClass } from '../lib/usePageMeta';
import CinematicBackground from '../components/CinematicBackground';
import { GOOGLE_OAUTH_CONFIGURED } from '../lib/googleOAuth';

const ICON_CLS = 'w-[1.125rem] h-[1.125rem]';
const ERR_CLS = 'mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200';

function GoogleMark() {
  return (
    <svg className="auth-google-mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#34A853" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.62 5.91c4.45-4.11 7.14-10.16 7.14-17.56z" />
      <path fill="#FBBC05" d="M10.53 28.59C10.02 27.09 9.73 25.49 9.73 24s.29-3.09.8-4.59l-7.98-6.19C.92 16.34 0 20.06 0 24s.92 7.66 2.55 10.78l7.98-6.19z" />
      <path fill="#EA4335" d="M24 48c6.48 0 11.93-2.13 15.91-5.89l-7.62-5.91c-2.11 1.41-4.81 2.24-8.29 2.24-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GoogleAuthButton({ label, onGoogleAccessToken, onGoogleError, disabled }) {
  const startGoogleLogin = useGoogleLogin({
    prompt: 'select_account',
    onSuccess: (response) => response.access_token ? onGoogleAccessToken(response.access_token) : onGoogleError(),
    onError: onGoogleError,
    onNonOAuthError: onGoogleError,
  });

  return (
    <button
      type="button"
      className="auth-social-btn"
      disabled={disabled}
      aria-label={label}
      onClick={() => startGoogleLogin()}
    >
      <GoogleMark />
      <span>{label}</span>
    </button>
  );
}

function SocialButtons({ onGoogleAccessToken, onGoogleError, signup = false, disabled = false }) {
  const googleLabel = signup ? 'Sign up with Google' : 'Continue with Google';

  return (
    <div className="auth-social-buttons">
      {GOOGLE_OAUTH_CONFIGURED ? (
        <GoogleAuthButton
          label={googleLabel}
          onGoogleAccessToken={onGoogleAccessToken}
          onGoogleError={onGoogleError}
          disabled={disabled}
        />
      ) : (
        <button type="button" className="auth-social-btn" disabled aria-label={googleLabel} title="Set VITE_GOOGLE_CLIENT_ID to a valid Google OAuth client ID.">
          <GoogleMark />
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
      navigate(isAdminUser(auth.user) ? '/admin' : '/', { replace: true });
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
  const [pendingGoogle, setPendingGoogle] = useState(null);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setPendingGoogle(null); setBusy(true);
    try {
      const res = await auth.login(username.trim(), password, returnUrl);
      navigate(isAdminUser(res.data.user) ? '/admin' : '/', { replace: true });
    } catch (err) { setBusy(false); setError(err.message || 'Incorrect username or password.'); }
  };
  const continueWithGoogle = async (accessToken) => {
    setError(''); setPendingGoogle(null); setBusy(true);
    try {
      const res = await auth.loginWithGoogle(accessToken, { mode: 'login', returnUrl });
      navigate(isAdminUser(res.data.user) ? '/admin' : '/', { replace: true });
    } catch (err) {
      setBusy(false);
      const profile = err.data?.pendingGoogleUser;
      if (err.status === 404 && err.data?.code === 'USER_NOT_FOUND' && profile?.email) {
        setPendingGoogle({ accessToken, profile });
        return;
      }
      setError(err.message || 'Google sign-in failed. Please try again.');
    }
  };
  const signupWithPendingGoogle = async () => {
    if (!pendingGoogle || busy) return;
    setError(''); setBusy(true);
    try {
      const res = await auth.loginWithGoogle(pendingGoogle.accessToken, { mode: 'signup', acceptTerms: true });
      navigate(isAdminUser(res.data.user) ? '/admin' : '/', { replace: true });
    } catch (err) {
      setBusy(false);
      setError(err.message || 'Google sign-up failed. Please try again.');
    }
  };
  const googleError = () => {
    setBusy(false);
    setPendingGoogle(null);
    setError('Google sign-in could not be completed. Please try again.');
  };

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
              {pendingGoogle && (
                <div className="auth-google-signup-prompt" role="alert" aria-live="assertive">
                  <p className="auth-google-signup-prompt__message">
                    No account found for {pendingGoogle.profile.email}. Please sign up first.
                  </p>
                  <p className="auth-google-signup-prompt__terms">
                    By selecting Sign Up Now, you agree to our Terms of Service and Privacy Policy.
                  </p>
                  <button
                    type="button"
                    className="auth-google-signup-prompt__button"
                    disabled={busy}
                    onClick={signupWithPendingGoogle}
                  >
                    {busy && (
                      <svg className="auth-google-signup-prompt__spinner" viewBox="0 0 20 20" aria-hidden="true">
                        <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="30 14" />
                      </svg>
                    )}
                    {busy ? 'Creating account…' : 'Sign Up Now'}
                  </button>
                </div>
              )}
              <form id="login-form" noValidate className="auth-form-stack" onSubmit={submit}>
                <div>
                  <label htmlFor="username" className="auth-visually-hidden-label">Username or email</label>
                  <div className="auth-input-wrap">
                    <input type="text" id="username" name="username" required autoComplete="username" className="auth-input" placeholder="Enter your username or email" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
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
              <SocialButtons onGoogleAccessToken={continueWithGoogle} onGoogleError={googleError} disabled={busy} />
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
  useEffect(() => {
    if (!done && !auth.loading && auth.authenticated) {
      navigate(isAdminUser(auth.user) ? '/admin' : '/', { replace: true });
    }
  }, [done, auth.loading, auth.authenticated, auth.user, navigate]);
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
  const continueWithGoogle = async (accessToken) => {
    setError(''); setBusy(true);
    try {
      const res = await auth.loginWithGoogle(accessToken, { mode: 'signup', acceptTerms: f.agree });
      navigate(isAdminUser(res.data.user) ? '/admin' : '/', { replace: true });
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
                  <SocialButtons onGoogleAccessToken={continueWithGoogle} onGoogleError={googleError} signup disabled={busy} />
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
