// Thin API client for the Node server (same JSON contract the PHP backend used).
let csrfPromise = null;
const GET_CACHE_TTL = 30_000;
const GET_CACHE_LIMIT = 60;
const getCache = new Map();
const getInflight = new Map();

export function csrfToken() {
  if (!csrfPromise) {
    csrfPromise = fetch('/api/auth?action=csrf', { credentials: 'same-origin' })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.data?.csrf_token) {
          throw new Error(result.error || 'Could not initialize secure request token.');
        }
        return result.data.csrf_token;
      })
      .catch((e) => { csrfPromise = null; throw e; });
  }
  return csrfPromise;
}
export const resetCsrf = () => { csrfPromise = null; };

export async function get(url) {
  const cacheable = url.startsWith('/api/catalog?') || url === '/api/catalog';
  const cached = cacheable ? getCache.get(url) : null;
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  if (cacheable && getInflight.has(url)) return getInflight.get(url);

  const request = (async () => {
    const r = await fetch(url, { credentials: 'same-origin' });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.success === false) {
      const err = new Error(data.error || 'Request failed.');
      err.data = data; err.status = r.status;
      throw err;
    }
    if (cacheable) {
      if (getCache.size >= GET_CACHE_LIMIT) getCache.delete(getCache.keys().next().value);
      getCache.set(url, { data, expiresAt: Date.now() + GET_CACHE_TTL });
    }
    return data;
  })();
  if (!cacheable) return request;
  getInflight.set(url, request);
  try {
    return await request;
  } finally {
    getInflight.delete(url);
  }
}

/** Mutate with CSRF. `fields` may be a plain object or a FormData (for file uploads). */
async function mutate(method, url, fields = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await csrfToken();
    let body;
    if (typeof FormData !== 'undefined' && fields instanceof FormData) {
      fields.set('csrf_token', token);
      body = fields;
    } else {
      body = new URLSearchParams({ ...fields, csrf_token: token });
    }
    const response = await fetch(url, { method, credentials: 'same-origin', body });
    const data = await response.json().catch(() => ({}));
    if (response.status === 419 && attempt === 0) {
      resetCsrf();
      continue;
    }
    if (!response.ok || !data.success) {
      const err = new Error(data.error || 'Request failed.');
      err.data = data; err.status = response.status;
      throw err;
    }
    return data;
  }
  throw new Error('Request failed because its secure token could not be refreshed.');
}

export const post = (url, fields = {}) => mutate('POST', url, fields);
export const put = (url, fields = {}) => mutate('PUT', url, fields);

export const trackVisit = (path) => {
  try {
    const body = new URLSearchParams({ path });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', body);
    else fetch('/api/track', { method: 'POST', body, keepalive: true });
  } catch { /* best effort */ }
};
