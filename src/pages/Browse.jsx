import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PageShell from '../components/PageShell';
import FilterBar from '../components/FilterBar';
import { CarouselItem, GridCard } from '../components/Cards';
import Icon from '../lib/Icon';
import { Link, useNavigate } from '../lib/router';
import { get, subscribeToCatalogUpdates } from '../lib/api';
import usePageMeta from '../lib/usePageMeta';
import CinematicBackground from '../components/CinematicBackground';
import { isModernCatalogItem, isPosterResolutionSufficient } from '../lib/catalog';

const GRID_SKELETON = Array.from({ length: 12 });

function Row({ title, barClass, items, first }) {
  return (
    <section className={'reveal ' + (first ? 'py-8 bg-gradient-to-b from-transparent to-black/40 backdrop-blur-sm border-t border-orange-500/10' : 'py-6 bg-black/30 backdrop-blur-sm') + ' relative z-10'}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className={'w-1.5 h-8 ' + barClass + ' rounded-full'}></span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">{title}</h2>
          </div>
        </div>
        <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-4">
          {items.map((item) => <CarouselItem key={item.media_type + item.id} item={item} />)}
        </div>
      </div>
    </section>
  );
}

function HeroThumb({ item, onSelect }) {
  const [posterFailed, setPosterFailed] = useState(false);
  if (!isModernCatalogItem(item) || posterFailed) return null;
  return (
    <div
      onMouseEnter={() => onSelect(item)}
      onClick={() => { if (item.watch_url) onSelect(item, true); }}
      className="hero-thumb flex-shrink-0 w-[70px] sm:w-[90px] cursor-pointer rounded-lg overflow-hidden border-2 border-transparent bg-black/50 backdrop-blur-md hover:border-orange-500 transition-all duration-300 group relative"
    >
      <img src={item.poster_url} alt={item.title} onError={() => setPosterFailed(true)} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) setPosterFailed(true); }} className="w-full h-full aspect-poster object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
    </div>
  );
}

/**
 * One component drives Movies, Series and New Releases (they only differ by config):
 * cinematic hero with hover thumbnails, two curated rows, and a filterable load-more grid.
 */
export default function Browse({ cfg }) {
  usePageMeta(cfg.metaTitle, cfg.metaDescription);
  const navigate = useNavigate();
  const { mediaType, mode } = cfg;
  const [hero, setHero] = useState(null);       // currently displayed hero item
  const [thumbs, setThumbs] = useState([]);
  const [row1, setRow1] = useState([]);
  const [row2, setRow2] = useState([]);
  const [items, setItems] = useState([]);
  const [upcomingItems, setUpcomingItems] = useState([]);
  const [featuredUpcoming, setFeaturedUpcoming] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filters, setFilters] = useState({ genre: '', country: '' });
  const busy = useRef(false);
  const gridRequest = useRef(0);
  const addFeaturedUpcoming = useCallback((list) => {
    if (!list.length) return;
    setFeaturedUpcoming((previous) => {
      const seen = new Set(previous.map((item) => `${item.media_type}:${item.id}`));
      return previous.concat(list.filter((item) => {
        const key = `${item.media_type}:${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }));
    });
  }, []);

  // Hero + curated rows
  useEffect(() => {
    const heroUrl = mode === 'now_playing'
      ? '/api/catalog?type=now_playing&limit=20&availability=1'
      : `/api/catalog?type=trending&media=${mediaType}&window=week&limit=20&availability=1`;
    get(heroUrl).then((res) => {
      const list = ((res.data && res.data.items) || []).filter(isModernCatalogItem);
      addFeaturedUpcoming((res.data && res.data.upcoming) || []);
      if (!list.length) return;
      setHero(list[0]); setThumbs(list.slice(0, 6));
    }).catch(() => {});

    const loadRow = (row, set) => {
      const params = new URLSearchParams({ type: 'discover', media: mediaType, limit: '12', availability: '1' });
      Object.entries(row.params || {}).forEach(([k, v]) => params.set(k === 'with_genres' ? 'genre' : k, v));
      const url = mode === 'now_playing' && !Object.keys(row.params || {}).length
        ? '/api/catalog?type=now_playing&limit=12&availability=1'
        : '/api/catalog?' + params.toString();
      get(url).then((res) => {
        set(((res.data && res.data.items) || []).filter(isModernCatalogItem));
        addFeaturedUpcoming((res.data && res.data.upcoming) || []);
      }).catch(() => {});
    };
    loadRow(cfg.row1, setRow1); loadRow(cfg.row2, setRow2);
  }, [addFeaturedUpcoming, cfg, mediaType, mode]);

  // Grid (filterable, load more)
  const loadGrid = useCallback((pg, f, reset) => {
    if (busy.current && !reset) return Promise.resolve();
    busy.current = true;
    const requestId = ++gridRequest.current;
    let url;
    if (f.genre || f.country) {
      const p = new URLSearchParams({ type: 'discover', media: mediaType, page: String(pg), limit: '24', availability: '1' });
      if (f.genre) p.set('genre', f.genre);
      if (f.country) p.set('country', f.country);
      url = '/api/catalog?' + p.toString();
    } else if (mode === 'now_playing') url = `/api/catalog?type=now_playing&page=${pg}&limit=24&availability=1`;
    else url = `/api/catalog?type=trending&media=${mediaType}&window=week&page=${pg}&limit=24&availability=1`;
    const curatedRequest = reset && !f.genre && !f.country
      ? get(`/api/catalog?type=curated&media=${mediaType}`).catch((error) => {
        console.error('Curated catalog failed to load:', error);
        return null;
      })
      : Promise.resolve({ data: { items: [] } });
    return Promise.all([get(url), curatedRequest]).then(([res, curated]) => {
      if (requestId !== gridRequest.current) return;
      const baseList = ((res.data && res.data.items) || []).filter(isModernCatalogItem);
      const curatedList = ((curated?.data && curated.data.items) || [])
        .filter(isModernCatalogItem)
        .sort((a, b) => (Date.parse(b.uploaded_at || b.created_at || '') || 0) - (Date.parse(a.uploaded_at || a.created_at || '') || 0));
      const seen = new Set();
      const list = [...curatedList, ...baseList].filter((item) => {
        const key = `${item.media_type}:${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const upcoming = ((res.data && res.data.upcoming) || []).filter(isModernCatalogItem);
      setTotalPages((res.data && res.data.total_pages) || 1);
      setItems((prev) => (reset ? list : prev.concat(list)));
      setUpcomingItems((prev) => (reset ? upcoming : prev.concat(upcoming)));
      setLoaded(true);
    }).catch((error) => {
      if (requestId === gridRequest.current) console.error('Catalog grid failed to load:', error);
    }).finally(() => {
      if (requestId === gridRequest.current) busy.current = false;
    });
  }, [mediaType, mode]);

  useEffect(() => { setPage(1); loadGrid(1, filters, true); }, [filters, loadGrid]);
  useEffect(() => subscribeToCatalogUpdates(() => {
    setPage(1);
    loadGrid(1, filters, true);
  }), [filters, loadGrid]);

  const loadMore = () => {
    if (busy.current || page >= totalPages) return;
    const next = page + 1;
    setPage(next);
    setLoadingMore(true);
    loadGrid(next, filters, false).finally(() => setLoadingMore(false));
  };
  const h = hero;
  const upcomingDisplayItems = useMemo(() => {
    const candidates = filters.genre || filters.country
      ? upcomingItems
      : [...featuredUpcoming, ...upcomingItems];
    const seen = new Set();
    return candidates.filter((item) => {
      const key = `${item.media_type}:${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [featuredUpcoming, filters.country, filters.genre, upcomingItems]);

  return (
    <PageShell activePage={cfg.activePage} mediaType={mediaType} mobileSearchAtFilters>
      <section className="relative min-h-[78vh] lg:min-h-[88vh] flex items-end overflow-hidden catalog-hero" id="hero">
        <CinematicBackground />

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-20 pb-4 pt-16">
          <div id="hero-content" className="text-center max-w-4xl mx-auto animate-fade-in-up">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-orange-300 mb-4" id="hero-badge">
              <Icon name={cfg.badgeIcon} className="w-3.5 h-3.5" /> {cfg.badge}
            </p>
            <h1 id="hero-title" className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white leading-tight drop-shadow-2xl transition-all duration-500">{h ? h.title : cfg.heroTitle}</h1>
            <div id="hero-meta" className="flex flex-wrap justify-center gap-3 mt-3 text-sm text-gray-300 font-medium">
              <span id="hero-year" className="meta-pill font-mono">{h ? h.year : ''}</span>
              <span id="hero-rating" className="meta-pill meta-pill--rating">{h && <><Icon name="star" className="w-3 h-3 text-yellow-400" /> {Number(h.vote_average || 0).toFixed(1)}</>}</span>
            </div>
            <p id="hero-desc" className="hero-description-clamp text-gray-200 mt-4 text-sm sm:text-base md:text-lg max-w-2xl mx-auto leading-relaxed drop-shadow-lg transition-all duration-500">{h ? (h.overview || '') : cfg.heroDesc}</p>
            <div className="hero-action-buttons flex flex-nowrap justify-center gap-3 sm:gap-4 mt-6">
              <Link id="hero-watch-btn" href={h ? h.watch_url : '#'} className="hero-orange-button px-4 sm:px-8 py-3 font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-2">
                <Icon name="play" className="w-5 h-5" /> Watch Now
              </Link>
              <button type="button" id="hero-watch-later-btn" className="hero-orange-button px-4 sm:px-8 py-3 font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-2">
                <Icon name="clock" className="w-5 h-5" /> Watch Later
              </button>
            </div>
          </div>
          <div className="mt-4 flex justify-center gap-3 overflow-x-auto hide-scrollbar pb-2 px-4" id="hero-thumbs">
            {thumbs.map((item) => (
              <HeroThumb key={item.media_type + item.id} item={item} onSelect={(selected, open = false) => {
                if (open) navigate(selected.watch_url);
                else setHero(selected);
              }} />
            ))}
          </div>
        </div>
      </section>

      <FilterBar mediaType={mediaType} onGenreChange={(g) => setFilters((f) => ({ ...f, genre: g }))} onCountryChange={(c) => setFilters((f) => ({ ...f, country: c }))} />

      <Row first title={cfg.row1.title} barClass="bg-orange-500" items={row1} />
      <Row title={cfg.row2.title} barClass="bg-blue-500" items={row2} />

      {loaded && upcomingDisplayItems.length > 0 && (
        <section id="upcoming-grid-section" className="reveal py-10 bg-black/40 backdrop-blur-sm relative z-10">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <h2 id="upcoming-grid-title" className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <span className="section-icon"><Icon name={cfg.gridIcon} className="w-4 h-4" /></span>
                {mediaType === 'tv' ? 'Upcoming Series' : 'Upcoming Movies'}
              </h2>
              <Link href={mediaType === 'tv' ? '/upcoming?media=tv' : '/upcoming'} className="home-browse-link shrink-0">
                View All <Icon name="chevron" className="w-4 h-4" />
              </Link>
            </div>
            <div id="upcomingMovieGrid" className="flex gap-4 overflow-x-auto hide-scrollbar pb-4">
              {upcomingDisplayItems.map((item, i) => <CarouselItem key={item.media_type + item.id + '-upcoming-' + i} item={item} />)}
            </div>
          </div>
        </section>
      )}

      <section id="grid-section" className="reveal py-10 bg-black/50 backdrop-blur-sm relative z-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 id="grid-title" className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 mb-6">
            <span className="section-icon" id="grid-title-icon"><Icon name={cfg.gridIcon} className="w-4 h-4" /></span> {cfg.gridTitle}
          </h2>
          {!loaded && (
            <div id="grid-skeleton" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
              {GRID_SKELETON.map((_, i) => <div key={i} className="skeleton-box aspect-poster rounded-xl"></div>)}
            </div>
          )}
          {loaded && (
            <div id="movieGrid" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
              {items.map((item, i) => <GridCard key={item.media_type + item.id + '-' + i} item={item} />)}
            </div>
          )}
          {loaded && page < totalPages && (
            <div id="loaderContainer" className="flex justify-center mt-8">
              <button
                type="button"
                id="loadMoreBtn"
                onClick={loadMore}
                disabled={loadingMore}
                aria-busy={loadingMore}
                className="load-more-button px-8 py-3 font-bold transition-all duration-300"
              >
                {loadingMore ? 'Loading…' : cfg.loadMore}
              </button>
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}

export const MOVIES_CFG = {
  mediaType: 'movie', mode: 'trending', activePage: 'movies',
  metaTitle: 'Browse Movies — CineNova', metaDescription: 'Browse popular, top-rated, and trending movies on CineNova, with genre and country filters plus instant search.',
  heroTitle: 'Browse Movies', heroDesc: 'Discover your next favorite film.', badge: 'Full Movie Library', badgeIcon: 'film',
  row1: { title: 'Popular Action Movies', params: { with_genres: '28' } }, row2: { title: 'Top Rated Movies', params: { sort: 'vote_average.desc' } },
  gridTitle: 'All Movies', gridIcon: 'film', loadMore: 'Load More Movies',
};
export const SERIES_CFG = {
  mediaType: 'tv', mode: 'trending', activePage: 'series',
  metaTitle: 'Browse Series — CineNova', metaDescription: 'Browse popular, top-rated, and trending series on CineNova, with genre and country filters plus instant search.',
  heroTitle: 'Browse Series', heroDesc: 'Discover your next favorite series.', badge: 'Full Series Library', badgeIcon: 'tv',
  row1: { title: 'Popular Drama Series', params: { with_genres: '18' } }, row2: { title: 'Top Rated Series', params: { sort: 'vote_average.desc' } },
  gridTitle: 'All Series', gridIcon: 'tv', loadMore: 'Load More Series',
};
export const NEW_RELEASES_CFG = {
  mediaType: 'movie', mode: 'now_playing', activePage: 'new-releases',
  metaTitle: 'New Releases — CineNova', metaDescription: 'Browse the newest movies now playing on CineNova, with genre and country filters plus instant search.',
  heroTitle: 'New Releases', heroDesc: 'The newest titles, fresh this week.', badge: 'New Releases', badgeIcon: 'calendar',
  row1: { title: 'Fresh This Week', params: {} }, row2: { title: 'Top Rated New Releases', params: { sort: 'vote_average.desc' } },
  gridTitle: 'All New Releases', gridIcon: 'calendar', loadMore: 'Load More New Releases',
};
