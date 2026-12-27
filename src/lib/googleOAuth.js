export const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const GOOGLE_OAUTH_CONFIGURED = /^[\w-]+\.apps\.googleusercontent\.com$/i.test(GOOGLE_CLIENT_ID);
