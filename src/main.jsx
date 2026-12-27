import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './css/tailwind.css';
import './css/style.css';
import './css/admin.css';
import './css/modern.css';
import './css/auth.css';
import './css/admin-shell.css';
import App from './App';
import { GOOGLE_CLIENT_ID, GOOGLE_OAUTH_CONFIGURED } from './lib/googleOAuth';

createRoot(document.getElementById('root')).render(
  GOOGLE_OAUTH_CONFIGURED
    ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale="en"><App /></GoogleOAuthProvider>
    : <App />,
);
