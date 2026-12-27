import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../lib/Icon';
import PageShell from '../components/PageShell';
import { get, post, subscribeToCatalogUpdates } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import usePageMeta from '../lib/usePageMeta';

const PROGRESS_PREFIX = 'cinenova_progress_';
const LAST_EP_PREFIX = 'cinenova_last_ep_';
const LEGACY_PROGRESS_PREFIX = 'cinenova_watch_progress';
const DEFAULT_INTERPRETERS = ['Rocky', 'Sankara', 'Junior Giti', 'Gahenda', 'PK'];

function readProgressRecords() {
  const records = [];
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key || (!key.startsWith(PROGRESS_PREFIX) && !key.startsWith(LEGACY_PROGRESS_PREFIX))) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        if (key.startsWith(PROGRESS_PREFIX)) {
          if (value && value.id != null && Number(value.duration_seconds) > 0) records.push(value);
        } else if (Array.isArray(value)) {
          records.push(...value.filter((item) => item && item.id != null && Number(item.duration_seconds) > 0));
        }
      } catch (error) {
        console.warn(`Could not read saved playback progress from ${key}.`, error);
      }
    }
  } catch (error) {
    console.warn('Could not read saved playback progress from this device.', error);
  }

  const latestByEpisode = new Map();
  records.forEach((record) => {
    const key = `${record.media_type || 'movie'}:${record.id}:${record.season_number || 0}:${record.episode_number || 0}`;
    const current = latestByEpisode.get(key);
    const timestamp = new Date(record.updatedAt || record.updated_at || 0).getTime() || 0;
    const currentTimestamp = new Date(current?.updatedAt || current?.updated_at || 0).getTime() || 0;
    if (!current || timestamp >= currentTimestamp) latestByEpisode.set(key, record);
  });
  return [...latestByEpisode.values()].sort((a, b) => (
    (new Date(b.updatedAt || b.updated_at || 0).getTime() || 0)
    - (new Date(a.updatedAt || a.updated_at || 0).getTime() || 0)
  ));
}

function formatTime(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const remainder = value % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function watchUrl(item, episodeNumber) {
  const type = item.media_type === 'tv' ? 'tv' : 'movie';
  const id = encodeURIComponent(item.id || item.tmdb_id || 0);
  return `watch.html?id=${id}&type=${type}${type === 'tv' ? `&ep=${Math.max(1, Number(episodeNumber) || 1)}` : ''}`;
}

const ProgressCard = memo(function ProgressCard({ item, onRemove }) {
  const duration = Number(item.duration_seconds) || 0;
  const position = Math.min(Number(item.position_seconds) || 0, duration);
  const remaining = Math.max(0, duration - position);
  const percentage = duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0;
  const isSeries = item.media_type === 'tv';
  const episode = Number(item.episode_number) || 1;
  return (
    <div className="agas-progress-card group relative w-[132px] flex-shrink-0 sm:w-[150px]">
      <Link href={watchUrl(item, episode)} className="block">
        <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-white/5">
          <img src={item.poster_url || ''} alt={item.title || 'Continue watching'} className="h-full w-full object-cover" loading="lazy" decoding="async" />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent px-2.5 pb-3 pt-8 text-[11px] font-semibold text-white">
            {isSeries ? `Ep ${episode} • ${formatTime(remaining)} left` : `${formatTime(remaining)} left`}
          </span>
          <span className="agas-progress-card__bar" style={{ width: `${percentage}%` }} />
        </div>
        <p className="mt-2 truncate text-xs font-semibold text-white">{item.title || 'Untitled'}</p>
      </Link>
      <button type="button" className="agas-progress-card__remove" aria-label={`Remove ${item.title} from Continue Watching`} title="Remove"
        onClick={() => onRemove(item)}>
        <Icon name="close" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
});

const DubbedCard = memo(function DubbedCard({ item, progress }) {
  const isSeries = item.media_type === 'tv';
  const episodeCount = Number(item.episode_count) || 0;
  const percentage = progress && Number(progress.duration_seconds) > 0
    ? Math.min(100, Math.max(0, (Number(progress.position_seconds) / Number(progress.duration_seconds)) * 100))
    : 0;
  const typeLabel = isSeries
    ? `Agasobanuye Series${episodeCount ? ` · ${episodeCount} Episodes` : ''}`
    : 'Agasobanuye Movie';
  return (
    <Link href={watchUrl(item, progress?.episode_number || 1)} aria-label={`Watch ${item.title}`} className="agas-dubbed-card movie-card group block min-w-0 overflow-hidden rounded-xl border border-white/10 bg-black/45 transition-all">
      <div className="relative aspect-[2/3] overflow-hidden bg-white/5">
        <img src={item.poster_url || ''} alt={item.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" decoding="async" />
        <span className="agas-dubbed-card__type">{typeLabel}</span>
        {percentage > 0 && <span className="agas-progress-card__bar" style={{ width: `${percentage}%` }} />}
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black via-black/80 to-transparent p-3 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <p className="truncate text-sm font-bold text-white">{item.title}</p>
          <p className="mt-1 truncate text-[10px] text-gray-300">{item.year || ''}{item.interpreter ? ` · ${item.interpreter}` : ''}</p>
          <span className="card-action card-watch-button mt-2 w-full rounded-lg py-2 text-center text-[11px] font-bold">Watch Now</span>
        </div>
      </div>
    </Link>
  );
});

function uploadTime(item) {
  const timestamp = Date.parse(item.uploaded_at || item.created_at || '');
  return Number.isFinite(timestamp) ? timestamp : Number(item.catalog_order) || 0;
}

export default function Agasobanuye() {
  usePageMeta('Agasobanuye — CineNova', 'Browse Kinyarwanda-dubbed movies and series on CineNova.');
  const auth = useAuth();
  const navigate = useNavigate();
  const params = useSearchParams();
  const searchString = params.toString();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [query, setQuery] = useState(() => params.get('q') || '');
  const [interpreter, setInterpreter] = useState(() => params.get('musobanuzi') || '');
  const [progress, setProgress] = useState(readProgressRecords);

  useEffect(() => {
    let active = true;
    const loadCatalog = () => {
      setStatus('loading');
      get('/api/catalog?type=agasobanuye')
        .then((response) => {
          if (!active) return;
          setRows((response.data?.rows || []).filter((row) => row.items?.length));
          setStatus('ready');
        })
        .catch((error) => {
          if (!active) return;
          console.error('Agasobanuye catalog failed to load:', error);
          setStatus('error');
        });
    };
    loadCatalog();
    const unsubscribe = subscribeToCatalogUpdates(loadCatalog);
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    const onStorage = () => setProgress(readProgressRecords());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    setQuery(params.get('q') || '');
    setInterpreter(params.get('musobanuzi') || '');
  }, [searchString]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchString);
      const trimmedQuery = query.trim();
      if (trimmedQuery) next.set('q', trimmedQuery);
      else next.delete('q');
      if (interpreter) next.set('musobanuzi', interpreter);
      else next.delete('musobanuzi');
      const nextSearch = next.toString();
      if (nextSearch !== searchString) navigate(`/agasobanuye${nextSearch ? `?${nextSearch}` : ''}`, { replace: true });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, interpreter, navigate, searchString]);

  const items = useMemo(() => rows.flatMap((row) => (
    (row.items || []).map((item) => ({ ...item, genre: item.genre || row.genre }))
  )), [rows]);
  const interpreters = useMemo(() => {
    const names = [...new Set(items.map((item) => String(item.interpreter || '').trim()).filter(Boolean))];
    return [...new Set([...DEFAULT_INTERPRETERS, ...names])];
  }, [items]);
  const results = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return items.filter((item) => (
      (!interpreter || String(item.interpreter || '').toLocaleLowerCase() === interpreter.toLocaleLowerCase())
      && (!term || `${item.title || ''} ${item.interpreter || ''} ${item.genre || ''}`.toLocaleLowerCase().includes(term))
    ));
  }, [items, query, interpreter]);
  const { progressByTitle, continueItems } = useMemo(() => {
    const titles = new Map(items.map((item) => [`${item.media_type}:${item.id}`, item]));
    const latest = new Map();
    progress.forEach((record) => {
      const key = `${record.media_type || 'movie'}:${record.id}`;
      const title = titles.get(key);
      if (!title || Number(record.duration_seconds) <= 0 || Number(record.position_seconds) <= 0) return;
      const previous = latest.get(key);
      const timestamp = new Date(record.updatedAt || record.updated_at || 0).getTime() || 0;
      const previousTimestamp = new Date(previous?.updatedAt || previous?.updated_at || 0).getTime() || 0;
      if (!previous || timestamp >= previousTimestamp) latest.set(key, record);
    });
    const continueByTitle = new Map();
    latest.forEach((record, key) => {
      const title = titles.get(key);
      if (title) continueByTitle.set(key, { ...title, ...record, poster_url: title.poster_url || record.poster_url });
    });
    return {
      progressByTitle: latest,
      continueItems: [...continueByTitle.values()].sort((a, b) => (
      (new Date(b.updatedAt || b.updated_at || 0).getTime() || 0)
      - (new Date(a.updatedAt || a.updated_at || 0).getTime() || 0)
      )),
    };
  }, [items, progress]);

  const latestItems = useMemo(() => [...items]
    .sort((a, b) => uploadTime(b) - uploadTime(a))
    .slice(0, 12), [items]);

  const updateStoredProgress = useCallback((predicate, update) => {
    try {
      const keys = [];
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key && key.startsWith(LEGACY_PROGRESS_PREFIX)) keys.push(key);
      }
      keys.forEach((key) => {
        const records = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(records)) return;
        const remaining = records.filter((record) => !predicate(record));
        if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
        else localStorage.removeItem(key);
      });
      update();
      setProgress(readProgressRecords());
    } catch (error) {
      console.error('Could not update saved playback progress.', error);
      auth.notify('Playback progress could not be updated on this device.', 'error');
    }
  }, [auth.notify]);

  const removeProgress = useCallback((record) => {
    const id = String(record.id);
    const episode = Number(record.episode_number) || 0;
    const localKey = `${PROGRESS_PREFIX}${id}_ep_${episode || 1}`;
    updateStoredProgress((item) => (
      String(item.id) === id
      && (item.media_type || 'movie') === (record.media_type || 'movie')
      && Number(item.season_number || 0) === Number(record.season_number || 0)
      && Number(item.episode_number || 0) === episode
    ), () => {
      localStorage.removeItem(localKey);
      const lastEpisodeKey = `${LAST_EP_PREFIX}${id}`;
      if (localStorage.getItem(lastEpisodeKey) === String(episode)) localStorage.removeItem(lastEpisodeKey);
    });
    if (auth.authenticated) {
      post('/api/watch-progress', {
        action: 'complete', media_type: record.media_type || 'movie', item_id: id,
        season_number: Number(record.season_number) || 0, episode_number: episode,
      }).catch((error) => {
        console.error('Could not remove account playback progress:', error);
        auth.notify('Removed from this device, but account progress could not be synced.', 'error');
      });
    }
  }, [auth.authenticated, auth.notify, updateStoredProgress]);

  const clearAllProgress = useCallback(() => {
    try {
      const keys = [];
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key && (key.startsWith(PROGRESS_PREFIX) || key.startsWith(LAST_EP_PREFIX) || key.startsWith(LEGACY_PROGRESS_PREFIX))) keys.push(key);
      }
      keys.forEach((key) => localStorage.removeItem(key));
      setProgress([]);
      if (auth.authenticated) {
        post('/api/watch-progress', { action: 'clear' })
          .then(() => auth.notify('Continue Watching cleared.'))
          .catch((error) => {
            console.error('Could not clear account playback progress:', error);
            auth.notify('Cleared on this device, but account progress could not be synced.', 'error');
          });
      } else auth.notify('Continue Watching cleared.');
    } catch (error) {
      console.error('Could not clear saved playback progress.', error);
      auth.notify('Playback progress could not be cleared.', 'error');
    }
  }, [auth.authenticated, auth.notify]);

  return (
    <PageShell activePage="agasobanuye" mediaType="movie" hideHeaderSearch>
      <section className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-400">Kinyarwanda audio</p>
          <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Agasobanuye</h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-300">Movies and series with Kinyarwanda narration.</p>
        </header>

        {continueItems.length > 0 && (
          <section className="mb-8" aria-labelledby="agas-continue-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="agas-continue-heading" className="text-lg font-bold text-white sm:text-xl">Continue Watching</h2>
              <button type="button" className="agas-clear-progress" onClick={clearAllProgress}>Clear All</button>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-3 hide-scrollbar">
              {continueItems.map((item) => (
                <ProgressCard key={`${item.media_type}:${item.id}`} item={item} onRemove={removeProgress} />
              ))}
            </div>
          </section>
        )}

        <div className="header-search-wrap agasobanuye-search">
          <Icon name="search" className="header-search-icon" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search dubbed movies & series…" aria-label="Search Agasobanuye movies and series" autoComplete="off" />
          {query && <button type="button" className="header-search-clear" onClick={() => setQuery('')} aria-label="Clear search"><Icon name="close" className="h-4 w-4" /></button>}
        </div>

        <nav className="agas-interpreter-pills" aria-label="Filter by interpreter">
          {['', ...interpreters].map((name) => (
            <button key={name || 'all'} type="button" className={'agas-interpreter-pill' + (interpreter === name ? ' is-active' : '')}
              aria-pressed={interpreter === name} onClick={() => setInterpreter(name)}>
              {name || 'All'}
            </button>
          ))}
        </nav>

        <section className="mt-7" aria-labelledby="agas-results-heading">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="agas-results-heading" className="text-xl font-bold text-white sm:text-2xl">Search Results</h2>
            {status === 'ready' && <span className="text-xs text-gray-400">{results.length} title{results.length === 1 ? '' : 's'}</span>}
          </div>
          {status === 'loading' && <p className="py-12 text-center text-gray-400" role="status">Loading Agasobanuye titles…</p>}
          {status === 'error' && <p className="py-12 text-center text-red-300" role="alert">Could not load Agasobanuye titles. Please try again later.</p>}
          {status === 'ready' && !results.length && <p className="py-12 text-center text-gray-400">No dubbed titles match this search.</p>}
          {status === 'ready' && !!results.length && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {results.map((item) => (
                <DubbedCard key={`${item.media_type}-${item.id}`} item={item}
                  progress={progressByTitle.get(`${item.media_type}:${item.id}`)} />
              ))}
            </div>
          )}
        </section>

        {status === 'ready' && latestItems.length > 0 && (
          <section className="mt-10" aria-labelledby="agas-latest-heading">
            <div className="mb-4">
              <h2 id="agas-latest-heading" className="text-xl font-bold text-white sm:text-2xl">Latest Dubbed Releases</h2>
              <p className="mt-1 text-sm text-gray-400">Films Shyashya · Newest movies and series added.</p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {latestItems.map((item) => (
                <DubbedCard key={`latest-${item.media_type}-${item.id}`} item={item}
                  progress={progressByTitle.get(`${item.media_type}:${item.id}`)} />
              ))}
            </div>
          </section>
        )}
      </section>
    </PageShell>
  );
}
