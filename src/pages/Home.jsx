import { useEffect, useRef, useState } from 'react';
import PageShell from '../components/PageShell';
import CinematicBackground from '../components/CinematicBackground';
import AccountMenu from '../components/AccountMenu';
import Icon from '../lib/Icon';
import { Link } from '../lib/router';
import { get, post, subscribeToCatalogUpdates } from '../lib/api';
import { useAuth } from '../lib/auth';
import usePageMeta from '../lib/usePageMeta';
import { isModernCatalogItem, isPosterResolutionSufficient } from '../lib/catalog';

const REASONS = [
  { icon: 'sparkle', title: 'Stunning 4K picture', description: 'Enjoy vivid detail and cinematic color on supported screens.' },
  { icon: 'download', title: 'Take it offline', description: 'Keep your favorites close and pick up wherever you left off.' },
  { icon: 'devices', title: 'Every screen, one place', description: 'Move from your phone to tablet, laptop, or TV with ease.' },
  { icon: 'shield', title: 'No interruptions', description: 'Settle in for the story without ads breaking the moment.' },
];
const FAQS = [
  { question: 'What can I watch on CineNova?', answer: 'Explore a growing collection of popular movies and series, with new discoveries featured regularly.' },
  { question: 'Can I watch on different devices?', answer: 'Yes. CineNova is designed to work across phones, tablets, laptops, and larger screens.' },
  { question: 'Can I save titles for later?', answer: 'Use the bookmark control on a title to add it to your watchlist on this device.' },
  { question: 'How do I watch a trailer?', answer: 'Open a movie or series to see its details and any available trailer.' },
  { question: 'Does CineNova include TV shows?', answer: 'Yes. Browse popular series and open any title to explore available seasons and episodes.' },
];
const WATCHLIST_KEY = 'cinenova_watchlist';
const PROGRESS_KEY = 'cinenova_watch_progress';
const ITEM_PROGRESS_PREFIX = 'cinenova_progress_';
const SERIES_DETAILS_CACHE = new Map();
const userStorageKey = (key, userId) => `${key}_user_${userId}`;

function mergeLocalTitles(localItems, trendingItems) {
  const newestFirst = [...localItems].sort((a, b) => (
    (Date.parse(b.uploaded_at || b.created_at || '') || 0)
    - (Date.parse(a.uploaded_at || a.created_at || '') || 0)
  ));
  const seen = new Set();
  return [...newestFirst, ...trendingItems].filter((item) => {
    if (!isModernCatalogItem(item)) return false;
    const key = `${item.media_type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getSeriesDetails(id) {
  const key = String(id);
  if (!SERIES_DETAILS_CACHE.has(key)) {
    SERIES_DETAILS_CACHE.set(key, get(`/api/catalog?type=preview&id=${encodeURIComponent(key)}&media=tv`).then((result) => result.data));
  }
  return SERIES_DETAILS_CACHE.get(key);
}

function readList(key, label) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(stored)) return stored.filter((item) => item && item.id != null && typeof item.title === 'string');
    console.warn(`Could not read CineNova ${label}: stored data is not a list.`);
    return [];
  } catch (error) {
    console.warn(`Could not read CineNova ${label} from this device.`, error);
    return [];
  }
}

function readContinueItem(progressKey = PROGRESS_KEY) {
  const records = [];
  const addRecord = (record) => {
    if (!record || record.id == null || typeof record.title !== 'string') return;
    const duration = Number(record.duration_seconds) || 0;
    const position = Number(record.position_seconds) || 0;
    if (duration <= 0 || position <= 0 || duration - position < 10 || position / duration >= 0.95) return;
    records.push(record);
  };

  try {
    [progressKey, PROGRESS_KEY].filter((key, index, keys) => keys.indexOf(key) === index).forEach((key) => {
      const stored = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(stored)) stored.forEach(addRecord);
    });

    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key || !key.startsWith(ITEM_PROGRESS_PREFIX)) continue;
      try {
        addRecord(JSON.parse(localStorage.getItem(key) || 'null'));
      } catch (error) {
        console.warn(`Could not read saved playback progress from ${key}.`, error);
      }
    }
  } catch (error) {
    console.warn('Could not read CineNova playback progress from this device.', error);
  }

  const latestByTitle = new Map();
  records.forEach((record) => {
    const mediaType = record.media_type || 'movie';
    const episodeKey = `${mediaType}:${record.id}:${record.season_number || 0}:${record.episode_number || 0}`;
    const timestamp = new Date(record.updatedAt || record.updated_at || 0).getTime() || 0;
    const current = latestByTitle.get(episodeKey);
    const currentTimestamp = new Date(current?.updatedAt || current?.updated_at || 0).getTime() || 0;
    if (!current || timestamp >= currentTimestamp) latestByTitle.set(episodeKey, record);
  });

  return [...latestByTitle.values()].sort((a, b) =>
    (new Date(b.updatedAt || b.updated_at || 0).getTime() || 0)
    - (new Date(a.updatedAt || a.updated_at || 0).getTime() || 0))[0] || null;
}

/** Accessible poster rail with manual controls and visibility-aware movement. */
function Carousel({ id, speed, items, savedIds, onToggleSave, mediaType }) {
  const ref = useRef(null);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const track = ref.current;
    if (!track || !items.length || paused || hovered || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    let previousTime = 0;
    let visible = false;
    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    };
    const animate = (time) => {
      if (!visible || document.hidden) { stop(); return; }
      if (previousTime) {
        track.scrollLeft += speed * ((time - previousTime) / 20);
        if (track.scrollLeft >= track.scrollWidth - track.clientWidth) track.scrollLeft = 0;
      }
      previousTime = time;
      frame = window.requestAnimationFrame(animate);
    };
    const start = () => {
      if (visible && !document.hidden && !frame) frame = window.requestAnimationFrame(animate);
    };
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
        else stop();
      })
      : null;
    const onVisibilityChange = () => { if (document.hidden) stop(); else start(); };
    if (observer) observer.observe(track);
    else { visible = true; start(); }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stop();
    };
  }, [items, paused, hovered, speed]);
  const move = (direction) => {
    const track = ref.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(track.clientWidth * 0.8, 240), behavior: 'smooth' });
  };
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="home-rail-controls">
        <span className="home-rail-status"><span className={'home-live-dot' + (!paused && !hovered ? ' is-live' : '')}></span>{paused || hovered ? 'Paused' : 'Now showing'}</span>
        <div className="flex items-center gap-2">
          <button type="button" className="home-rail-toggle" onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Resume carousel' : 'Pause carousel'}>
            <Icon name={paused ? 'play' : 'pause'} className="w-4 h-4" /><span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button type="button" className="home-rail-arrow" onClick={() => move(-1)} aria-label="Scroll titles left"><Icon name="chevron" className="w-4 h-4 rotate-180" /></button>
          <button type="button" className="home-rail-arrow" onClick={() => move(1)} aria-label="Scroll titles right"><Icon name="chevron" className="w-4 h-4" /></button>
        </div>
      </div>
      <div className="carousel-track home-title-rail flex gap-4 overflow-x-auto scroll-smooth pb-4 hide-scrollbar" id={id} data-speed={speed} ref={ref} onPointerDown={() => setPaused(true)}>
        {items.map((item, i) => (
          <TitleCard key={(item.media_type || mediaType) + item.id} item={item} rank={i + 1} saved={savedIds.includes(`${mediaType}:${item.id}`)} onToggleSave={onToggleSave} mediaType={mediaType} />
        ))}
      </div>
    </div>
  );
}

function TitleCard({ item, rank, saved, onToggleSave, mediaType }) {
  const isSeries = mediaType === 'tv';
  const [posterFailed, setPosterFailed] = useState(false);
  const [detailsRequested, setDetailsRequested] = useState(false);
  const [episodeDetails, setEpisodeDetails] = useState(null);
  const [detailsError, setDetailsError] = useState(false);
  useEffect(() => {
    if (!isSeries || !detailsRequested || episodeDetails) return undefined;
    let active = true;
    getSeriesDetails(item.id).then((details) => {
      if (active) setEpisodeDetails({
        seasons: Number(details.number_of_seasons) || 0,
        episodes: Number(details.number_of_episodes) || 0,
      });
    }).catch(() => {
      SERIES_DETAILS_CACHE.delete(String(item.id));
      if (active) setDetailsError(true);
    });
    return () => { active = false; };
  }, [detailsRequested, episodeDetails, isSeries, item.id]);
  if (!isModernCatalogItem(item) || posterFailed) return null;
  return (
    <article className="home-title-card card-size-up group" onMouseEnter={() => isSeries && setDetailsRequested(true)} onFocusCapture={() => isSeries && setDetailsRequested(true)}>
      <Link href={item.watch_url || '#'} className="home-title-poster" aria-label={`Watch ${item.title}`}>
        <img src={item.poster_url || ''} alt={item.title} onError={() => setPosterFailed(true)} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) setPosterFailed(true); }} loading="lazy" decoding="async" width="342" height="513" />
        <span className="home-title-rank">{String(rank).padStart(2, '0')}</span>
        <span className="home-title-hover">
          <span className="home-title-play"><Icon name="play" className="w-5 h-5" /></span>
          <span className="home-title-hover-copy">{isSeries ? 'Explore episodes' : 'Quick play'}</span>
          {isSeries && <span className="home-episode-info" aria-live="polite">{detailsError ? 'Season details unavailable' : episodeDetails ? `${episodeDetails.seasons} seasons · ${episodeDetails.episodes} episodes` : detailsRequested ? 'Loading season details…' : 'Hover for season details'}</span>}
        </span>
        {isSeries && <span className="home-episode-chip">{episodeDetails ? `${episodeDetails.seasons} seasons` : 'Series'}</span>}
      </Link>
      <div className="home-title-details">
        <div className="min-w-0">
          <Link href={item.watch_url || '#'} className="home-title-name">{item.title}</Link>
          <p className="home-title-subline">{item.year || 'New'} <span>·</span> {isSeries ? 'TV Series' : (item.original_language || 'Film').toUpperCase()}</p>
        </div>
        <span className="home-title-rating"><Icon name="star" className="w-3.5 h-3.5" />{(Number(item.vote_average) || 0).toFixed(1)}</span>
      </div>
      <button type="button" className={'home-title-save' + (saved ? ' is-saved' : '')} onClick={() => onToggleSave(item, mediaType)} aria-label={saved ? `Remove ${item.title} from watchlist` : `Add ${item.title} to watchlist`} aria-pressed={saved}>
        <Icon name={saved ? 'check' : 'bookmark'} className="w-4 h-4" />
      </button>
    </article>
  );
}

function ShowcaseDevice({ item, device }) {
  if (!item) return null;
  const mediaLabel = item.media_type === 'tv' ? 'Series' : 'Movie';
  return (
    <Link href={item.watch_url || '#'} className={`home-device home-device--${device}`} aria-label={`Watch ${mediaLabel.toLowerCase()}: ${item.title}`}>
      <span className="home-device-screen">
        <img src={item.backdrop_url || item.poster_url || ''} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) event.currentTarget.style.visibility = 'hidden'; }} loading="lazy" decoding="async" />
        <span className="home-device-shade"></span>
        <span className="home-device-copy">
          <span className="home-device-type">{mediaLabel}</span>
          <span className="home-device-title">{item.title}</span>
        </span>
      </span>
      {device === 'laptop' && <span className="home-device-base" aria-hidden="true"></span>}
    </Link>
  );
}

export default function Home() {
  const auth = useAuth();
  usePageMeta('CineNova — Stream the Future of Entertainment', 'CineNova is a premium streaming destination for movies and series — trending titles, curated picks, and a library that keeps growing.');
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [localMovies, setLocalMovies] = useState([]);
  const [localSeries, setLocalSeries] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [upcomingState, setUpcomingState] = useState('loading');
  const [catalogState, setCatalogState] = useState({ movies: 'loading', series: 'loading', movieError: '', seriesError: '' });
  const [openFaq, setOpenFaq] = useState(-1);
  const [savedItems, setSavedItems] = useState(() => readList(WATCHLIST_KEY, 'watchlist'));
  const [continueItem, setContinueItem] = useState(() => readContinueItem());
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const catalogRequestId = useRef(0);

  useEffect(() => {
    if (auth.loading) return undefined;
    let active = true;
    if (!auth.authenticated || !auth.user) {
      setSavedItems(readList(WATCHLIST_KEY, 'watchlist'));
      setContinueItem(readContinueItem());
      return () => { active = false; };
    }

    const watchlistKey = userStorageKey(WATCHLIST_KEY, auth.user.id);
    const progressKey = userStorageKey(PROGRESS_KEY, auth.user.id);
    const syncAndLoad = async () => {
      try {
        const guestItems = readList(WATCHLIST_KEY, 'watchlist');
        if (guestItems.length) {
          await post('/api/watchlist', { action: 'sync', items: JSON.stringify(guestItems) });
          localStorage.removeItem(WATCHLIST_KEY);
        }
        const response = await get('/api/watchlist');
        const items = response.data.items || [];
        if (!active) return;
        setSavedItems(items);
        localStorage.setItem(watchlistKey, JSON.stringify(items));
      } catch (error) {
        console.warn('Could not sync or load the account watchlist.', error);
        if (active) setSavedItems(readList(watchlistKey, 'watchlist'));
      }

      try {
        const guestProgress = readList(PROGRESS_KEY, 'watch progress');
        if (guestProgress.length) {
          await post('/api/watch-progress', { action: 'sync', items: JSON.stringify(guestProgress) });
          localStorage.removeItem(PROGRESS_KEY);
        }
        const response = await get('/api/watch-progress');
        const items = response.data.items || [];
        if (!active) return;
        localStorage.setItem(progressKey, JSON.stringify(items));
        setContinueItem(readContinueItem(progressKey));
      } catch (error) {
        console.warn('Could not sync or load account playback progress.', error);
        if (active) setContinueItem(readContinueItem(progressKey));
      }
    };
    syncAndLoad();
    return () => { active = false; };
  }, [auth.loading, auth.authenticated, auth.user]);

  useEffect(() => {
    let active = true;
    const loadCatalog = () => {
      const requestId = ++catalogRequestId.current;
      const isCurrentRequest = () => active && requestId === catalogRequestId.current;
      get('/api/catalog?type=hero').then((res) => {
        if (!isCurrentRequest()) return;
        const slides = ((res.data && res.data.slides) || []).filter((item) => isModernCatalogItem(item) && (item.backdrop_url || item.poster_url));
        setMovies(slides);
        setCatalogState((state) => ({ ...state, movies: 'ready' }));
      }).catch((error) => {
        if (isCurrentRequest()) setCatalogState((state) => ({ ...state, movies: 'error', movieError: error.message || 'Movie titles could not be loaded.' }));
      });
      get('/api/catalog?type=trending&media=tv&window=week&limit=12').then((r) => {
        if (!isCurrentRequest()) return;
        setSeries(((r.data && r.data.items) || []).filter(isModernCatalogItem));
        setCatalogState((state) => ({ ...state, series: 'ready' }));
      }).catch((error) => {
        if (isCurrentRequest()) setCatalogState((state) => ({ ...state, series: 'error', seriesError: error.message || 'TV shows could not be loaded.' }));
      });
      get('/api/catalog?type=curated&media=movie').then((response) => {
        if (isCurrentRequest()) setLocalMovies(response.data?.items || []);
      }).catch((error) => {
        if (isCurrentRequest()) console.error('Local movie catalog failed to load:', error);
      });
      get('/api/catalog?type=curated&media=tv').then((response) => {
        if (isCurrentRequest()) setLocalSeries(response.data?.items || []);
      }).catch((error) => {
        if (isCurrentRequest()) console.error('Local series catalog failed to load:', error);
      });
      get('/api/catalog?type=upcoming&limit=12').then((response) => {
        if (!isCurrentRequest()) return;
        setUpcoming(((response.data && response.data.items) || []).filter(isModernCatalogItem));
        setUpcomingState('ready');
      }).catch((error) => {
        if (!isCurrentRequest()) return;
        console.error('Upcoming movies failed to load:', error);
        setUpcomingState('error');
      });
    };
    loadCatalog();
    const unsubscribe = subscribeToCatalogUpdates(loadCatalog);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const homeMovies = mergeLocalTitles(localMovies, movies);
  const homeSeries = mergeLocalTitles(localSeries, series);
  const showcaseItems = [homeSeries[0], homeMovies[2] || homeMovies[0], homeSeries[2] || homeSeries[1], homeMovies[5] || homeMovies[1], ...homeSeries, ...homeMovies]
    .filter(Boolean)
    .filter((item, index, items) => items.findIndex((candidate) => `${candidate.media_type}:${candidate.id}` === `${item.media_type}:${item.id}`) === index)
    .slice(0, 4);
  const isWatchlisted = (item, mediaType) => savedItems.some((saved) =>
    String(saved.id) === String(item.id) && (saved.media_type || 'movie') === mediaType);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  };
  const toggleWatchlist = (item, mediaType = 'movie') => {
    const itemId = String(item.id);
    const exists = isWatchlisted(item, mediaType);
    const next = exists
      ? savedItems.filter((saved) => String(saved.id) !== itemId || (saved.media_type || 'movie') !== mediaType)
      : [{ id: item.id, title: item.title, poster_url: item.poster_url, watch_url: item.watch_url, media_type: mediaType }, ...savedItems];
    try {
      const storageKey = auth.authenticated && auth.user ? userStorageKey(WATCHLIST_KEY, auth.user.id) : WATCHLIST_KEY;
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSavedItems(next);
      showToast(exists ? 'Removed from your watchlist' : 'Added to your watchlist');
      if (auth.authenticated && auth.user) {
        const request = exists
          ? post('/api/watchlist', { action: 'remove', media_type: mediaType, item_id: itemId })
          : post('/api/watchlist', { action: 'add', item: JSON.stringify({
            id: item.id, title: item.title, poster_url: item.poster_url, watch_url: item.watch_url, media_type: mediaType,
          }) });
        request.catch((error) => {
          console.warn('Could not sync watchlist change to the account.', error);
          showToast('Saved on this device; account sync failed');
        });
      }
    } catch {
      showToast('Could not save your watchlist on this device');
    }
  };
  return (
    <PageShell bodyClass="no-sidebar cinematic-page home-glass" sidebar={false}>
      <section className="home-welcome-hero" id="hero" aria-label="Welcome to CineNova">
        <CinematicBackground />
        <div className="home-welcome-topbar">
          <Link href="index.html" className="home-welcome-logo" aria-label="CineNova home"><img src="/images/logo.png" alt="" width="44" height="44" /></Link>
          <AccountMenu className="home-welcome-account" guestLinks />
        </div>
        <div className="home-welcome-content">
          <img className="home-welcome-mark" src="/images/logo.png" alt="" width="54" height="54" />
          <h1 className="home-welcome-wordmark"><span>Cine</span><strong>Nova</strong></h1>
          <p className="home-welcome-lead hero-description-clamp">Welcome to CineNova — enjoy trending movies and TV shows.</p>
          <p className="home-welcome-subtitle">Great stories. One premium streaming experience.</p>
          {!auth.authenticated && <p className="home-welcome-new">New to CineNova? <Link href="signup.html">Sign up free</Link></p>}
          {continueItem && (
            <Link
              href={continueItem.watch_url || `watch.html?id=${encodeURIComponent(continueItem.id)}&type=${encodeURIComponent(continueItem.media_type || 'movie')}${continueItem.season_number ? `&season=${encodeURIComponent(continueItem.season_number)}` : ''}${continueItem.episode_number ? `&ep=${encodeURIComponent(continueItem.episode_number)}` : ''}`}
              className="home-welcome-continue"
              aria-label={`Continue to watch ${continueItem.title}`}
            >
              <Icon name="play" className="w-4 h-4" />
              <span>Continue to Watch</span>
            </Link>
          )}
          <a className="home-welcome-down" href="#trending" aria-label="Browse trending titles"><Icon name="chevron-down" className="w-5 h-5" /></a>
        </div>
      </section>

      <section className="py-12 home-content-section" id="trending" aria-label="Trending movies">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-6 gap-3">
            <div>
              <p className="home-eyebrow"><span></span> The audience is watching</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3"><span className="section-icon"><Icon name="flame" className="w-4 h-4" /></span> Trending now</h2>
              <p className="text-gray-400 text-sm mt-1">Popular picks, ready for your next movie night</p>
            </div>
            <Link href="movies.html" className="home-browse-link">Explore all movies <Icon name="chevron" className="w-4 h-4" /></Link>
          </div>
          {catalogState.movies === 'loading' && !homeMovies.length
            ? <p className="home-catalog-message" role="status">Finding the week&apos;s most popular movies…</p>
            : homeMovies.length
              ? <Carousel id="track-trending-movies" speed={0.45} items={homeMovies} savedIds={savedItems.filter((item) => (item.media_type || 'movie') === 'movie').map((item) => `movie:${item.id}`)} onToggleSave={toggleWatchlist} mediaType="movie" />
              : catalogState.movies === 'error'
                ? <p className="home-catalog-message" role="alert">{catalogState.movieError}</p>
                : <p className="home-catalog-message" role="status">No trending movies are available right now.</p>}
        </div>
      </section>

      <section className="py-12 home-content-section" id="upcoming" aria-label="Upcoming movies">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="home-eyebrow"><span></span> On the horizon</p>
              <h2 className="flex items-center gap-3 text-2xl font-bold text-white sm:text-3xl"><span className="section-icon"><Icon name="film" className="w-4 h-4" /></span> Coming soon</h2>
              <p className="mt-1 text-sm text-gray-400">Movies to look forward to</p>
            </div>
            <Link href="/upcoming" className="home-browse-link">View all upcoming <Icon name="chevron" className="w-4 h-4" /></Link>
          </div>
          {upcomingState === 'loading'
            ? <p className="home-catalog-message" role="status">Finding upcoming movies…</p>
            : upcomingState === 'error'
              ? <p className="home-catalog-message" role="alert">Upcoming movies could not be loaded.</p>
              : upcoming.length
                ? <Carousel id="track-upcoming-movies" speed={0.35} items={upcoming} savedIds={savedItems.filter((item) => (item.media_type || 'movie') === 'movie').map((item) => `movie:${item.id}`)} onToggleSave={toggleWatchlist} mediaType="movie" />
                : <p className="home-catalog-message" role="status">No upcoming movies are available right now.</p>}
        </div>
      </section>

      <section className="py-12 sm:py-16 home-content-section" id="tv-shows" aria-label="Popular TV shows">
        <h2 className="sr-only" id="tv-showcase-title">TV shows and movies on every screen</h2>
        <div className="home-tv-showcase" role="group" aria-labelledby="tv-showcase-title">
          {catalogState.series === 'loading' && catalogState.movies === 'loading'
            ? <p className="home-catalog-message" role="status">Finding popular movies and series…</p>
            : showcaseItems.length
              ? <>
                <ShowcaseDevice item={showcaseItems[0]} device="tv" />
                <ShowcaseDevice item={showcaseItems[1]} device="laptop" />
                <ShowcaseDevice item={showcaseItems[2]} device="tablet" />
                <ShowcaseDevice item={showcaseItems[3]} device="phone" />
              </>
              : <p className="home-catalog-message" role="alert">{catalogState.seriesError || catalogState.movieError || 'Popular movies and series are unavailable right now.'}</p>}
        </div>
      </section>

      <section className="py-16 bg-black/30 backdrop-blur-sm border-y border-orange-500/10" id="reasons">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <p className="home-eyebrow justify-center"><span></span> Made for the way you watch</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">More reasons to press play</h2>
            <p className="text-gray-400 mt-2">A little more magic in every movie night.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="reasons-grid">
            {REASONS.map((r, i) => (
              <div key={r.title} className="home-perk-card group" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="section-icon w-12 h-12 rounded-xl mb-4 group-hover:scale-110 transition-transform duration-300"><Icon name={r.icon} className="w-6 h-6" /></div>
                <h3 className="text-xl font-bold text-white mb-2">{r.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-black/50 backdrop-blur-sm" id="faq">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          <div className="text-center mb-12">
            <p className="home-eyebrow justify-center"><span></span> Good to know</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">Frequently asked questions</h2>
            <p className="text-gray-400 mt-2">Quick answers, then back to the good stuff.</p>
          </div>
          <div className="space-y-3" id="faq-list">
            {FAQS.map((f, i) => <FaqItem key={f.question} f={f} open={openFaq === i} onToggle={() => setOpenFaq(openFaq === i ? -1 : i)} />)}
          </div>
        </div>
      </section>

      {toast && <div className="home-toast" role="status" aria-live="polite"><Icon name="check" className="w-4 h-4" />{toast}</div>}
    </PageShell>
  );
}

// Accordion item: only one open at a time (same behaviour as the original toggleFAQ()).
function FaqItem({ f, open, onToggle }) {
  const answer = useRef(null);
  const [h, setH] = useState(0);
  useEffect(() => { setH(open && answer.current ? answer.current.scrollHeight : 0); }, [open]);
  return (
    <div className="bg-black/40 backdrop-blur-lg border border-white/5 rounded-xl overflow-hidden hover:border-orange-500/20 transition-all duration-300 faq-item">
      <button type="button" className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 focus:outline-none rounded-xl transition-colors group" aria-expanded={open} onClick={onToggle}>
        <span className="text-white font-semibold text-sm sm:text-base group-hover:text-orange-400 transition-colors">{f.question}</span>
        <span className="faq-icon text-orange-500 text-xl flex-shrink-0">+</span>
      </button>
      <div ref={answer} className="px-6 max-h-0 overflow-hidden transition-all duration-300 ease-in-out" style={{ maxHeight: h + 'px' }}>
        <p className="text-gray-400 pb-4 text-sm leading-relaxed">{f.answer}</p>
      </div>
    </div>
  );
}
