// Thin API client for the Node server (same JSON contract the PHP backend used).
let csrfPromise = null;
const GET_CACHE_TTL = 30_000;
const GET_CACHE_LIMIT = 60;
const CATALOG_UPDATED_EVENT = 'cinenova:catalog-updated';
const CATALOG_UPDATED_KEY = 'cinenova:catalog-updated';
const OWNER_PROFILE_UPDATED_EVENT = 'cinenova:owner-profile-updated';
const OWNER_PROFILE_UPDATED_KEY = 'cinenova:owner-profile-updated';
const getCache = new Map();
const getInflight = new Map();
let catalogCacheEpoch = 0;

function networkError(error) {
  const reason = error && error.message ? error.message : 'Failed to connect to server.';
  const wrapped = new Error(`Network error: ${reason}`);
  wrapped.cause = error;
  return wrapped;
}

async function fetchResponse(url, options) {
  try {
    return await fetch(url, options);
  } catch (error) {
    throw networkError(error);
  }
}

async function responseData(response) {
  let text;
  try {
    text = await response.text();
  } catch (error) {
    throw networkError(error);
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch (error) {
    if (response.ok) {
      const invalidResponse = new Error(`Error ${response.status}: Invalid JSON response from server.`);
      invalidResponse.status = response.status;
      throw invalidResponse;
    }
    return { error: text };
  }
}

function responseError(response, data, fallback) {
  const message = typeof data.error === 'string' && data.error.trim()
    ? data.error
    : response.statusText || fallback;
  const error = new Error(`Error ${response.status}: ${message}`);
  error.data = data;
  error.status = response.status;
  return error;
}

function clearCatalogCache() {
  catalogCacheEpoch += 1;
  getCache.clear();
  getInflight.clear();
}

export function invalidateCatalogCache() {
  clearCatalogCache();
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CATALOG_UPDATED_EVENT));
  try {
    window.localStorage.setItem(CATALOG_UPDATED_KEY, `${Date.now()}-${Math.random()}`);
  } catch (error) {
    console.warn('Could not notify other tabs that the catalog changed.', error);
  }
}

export function subscribeToCatalogUpdates(listener) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event) => {
    if (event.key !== CATALOG_UPDATED_KEY) return;
    clearCatalogCache();
    listener();
  };
  window.addEventListener(CATALOG_UPDATED_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CATALOG_UPDATED_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function notifyOwnerProfileUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(OWNER_PROFILE_UPDATED_EVENT));
  try {
    window.localStorage.setItem(OWNER_PROFILE_UPDATED_KEY, `${Date.now()}-${Math.random()}`);
  } catch (error) {
    console.warn('Could not notify other tabs that the owner profile changed.', error);
  }
}

export function subscribeToOwnerProfileUpdates(listener) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event) => {
    if (event.key === OWNER_PROFILE_UPDATED_KEY) listener();
  };
  window.addEventListener(OWNER_PROFILE_UPDATED_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(OWNER_PROFILE_UPDATED_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function csrfToken() {
  if (!csrfPromise) {
    csrfPromise = fetchResponse('/api/auth?action=csrf', { credentials: 'same-origin' })
      .then(async (response) => {
        const result = await responseData(response);
        if (!response.ok) throw responseError(response, result, 'Could not initialize secure request token.');
        if (!result.data?.csrf_token) {
          throw responseError(response, result, 'Could not initialize secure request token.');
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
    const requestEpoch = catalogCacheEpoch;
    const r = await fetchResponse(url, { credentials: 'same-origin' });
    const data = await responseData(r);
    if (!r.ok || data.success === false) {
      throw responseError(r, data, 'Request failed.');
    }
    if (cacheable && requestEpoch === catalogCacheEpoch) {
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
    if (getInflight.get(url) === request) getInflight.delete(url);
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
    const response = await fetchResponse(url, { method, credentials: 'same-origin', body });
    const data = await responseData(response);
    if (response.status === 419 && attempt === 0) {
      resetCsrf();
      continue;
    }
    if (!response.ok || !data.success) {
      throw responseError(response, data, 'Request failed.');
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
