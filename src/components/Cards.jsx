import { useState } from 'react';
import Icon from '../lib/Icon';
import { Link } from '../lib/router';
import { isModernCatalogItem, isPosterResolutionSufficient } from '../lib/catalog';

const fmtRating = (n) => (Number(n) || 0).toFixed(1);

function usePosterVisibility(item, onInvalid) {
  const [failed, setFailed] = useState(false);
  const invalidate = () => {
    setFailed(true);
    onInvalid?.();
  };
  const validateResolution = (event) => {
    if (!isPosterResolutionSufficient(event.currentTarget)) invalidate();
  };
  return [isModernCatalogItem(item) && !failed, invalidate, validateResolution];
}

/** Standard poster grid card (Movies/Series/New Releases pages, search results). */
export function GridCard({ item, inlineWatch = false, onInlineWatch, onInvalid, actionLabel = 'Watch Now' }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(item, onInvalid);
  const genreName = (item.genre_name || '').trim();
  const href = inlineWatch ? '#' : (item.watch_url || '#');
  if (!visible) return null;
  return (
    <Link
      href={href}
      onClick={inlineWatch ? (e) => { e.preventDefault(); onInlineWatch && onInlineWatch(item); } : undefined}
      className="movie-card card-size-up group relative block bg-black/40 backdrop-blur-sm rounded-xl overflow-hidden hover:scale-[1.04] transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/20 border border-white/5 hover:border-orange-500/30 reveal-card"
    >
      <div className="aspect-poster relative overflow-hidden">
        <img src={item.poster_url || ''} alt={item.title} onError={onPosterError} onLoad={onPosterLoad} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" loading="lazy" width="342" height="513" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
          <div className="flex items-center gap-1.5 text-yellow-400 text-xs font-bold mb-1">
            <Icon name="star" className="w-3.5 h-3.5" /> {fmtRating(item.vote_average)}
            {genreName && <span className="ml-auto text-orange-300 text-[10px] font-semibold normal-case">{genreName}</span>}
          </div>
          <div className="text-white text-sm font-bold truncate leading-tight mb-1">{item.title}</div>
          <div className="text-gray-300 text-[10px]">{item.year || ''}</div>
          <span className="card-action card-watch-button mt-2 w-full py-2 font-bold text-[11px] rounded-lg text-center">{actionLabel}</span>
        </div>
      </div>
    </Link>
  );
}

/** Fixed-width wrapper used to drop a grid card into a horizontal carousel. */
export function CarouselItem(props) {
  const [posterFailed, setPosterFailed] = useState(false);
  if (!isModernCatalogItem(props.item) || posterFailed) return null;
  return <div className="flex-shrink-0 w-[140px] sm:w-[160px] md:w-[180px] lg:w-[200px]"><GridCard {...props} onInvalid={() => setPosterFailed(true)} /></div>;
}

/** Rank/rating card used by the homepage Trending rows. */
export function TrendingCard({ item, rank }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(item);
  const lang = (item.original_language || '').toUpperCase();
  if (!visible) return null;
  return (
    <div className="flex-shrink-0 w-[150px] sm:w-[170px] md:w-[190px] relative">
      {rank > 0 && <span className="absolute -left-1 -top-1 z-10 w-8 h-8 rounded-full bg-black/70 border border-orange-500/40 flex items-center justify-center text-orange-400 font-extrabold text-sm">{rank}</span>}
      <Link href={item.watch_url || '#'} className="movie-card card-size-up group relative block bg-black/40 backdrop-blur-sm rounded-xl overflow-hidden hover:scale-[1.04] transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/20 border border-white/5 hover:border-orange-500/30">
        <div className="aspect-poster relative overflow-hidden">
          <img src={item.poster_url || ''} alt={item.title} onError={onPosterError} onLoad={onPosterLoad} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" loading="lazy" width="342" height="513" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
            <div className="flex items-center gap-1.5 text-yellow-400 text-xs font-bold mb-1"><Icon name="star" className="w-3.5 h-3.5" /> {fmtRating(item.vote_average)}</div>
            <div className="text-white text-sm font-bold truncate leading-tight mb-1">{item.title}</div>
            <div className="flex items-center gap-2 text-gray-300 text-[10px]">
              <span>{item.year || ''}</span>
              {lang && <span className="px-1.5 py-0.5 rounded bg-white/10">{lang}</span>}
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
}

/** Curated Agasobanuye card. */
export function AgasobanuyeCard({ movie }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(movie);
  const url = movie.watch_url || `watch.html?id=${encodeURIComponent(movie.id || movie.tmdb_id || 0)}&type=${movie.media_type === 'tv' ? 'tv' : 'movie'}`;
  if (!visible) return null;
  return (
    <Link href={url} className="flex-shrink-0 w-[140px] sm:w-[160px] md:w-[180px] lg:w-[200px] block">
      <div className="card-size-up group relative bg-black/40 backdrop-blur-sm rounded-xl overflow-hidden hover:scale-[1.04] transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/20 border border-white/5 hover:border-orange-500/30">
        <div className="aspect-[2/3] relative overflow-hidden">
          <img src={movie.poster_url || ''} alt={movie.title} onError={onPosterError} onLoad={onPosterLoad} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" loading="lazy" width="342" height="513" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
            <div className="flex items-center gap-2 text-yellow-400 text-xs font-bold mb-1"><Icon name="star" className="w-3.5 h-3.5" /> {fmtRating(movie.vote_average)}</div>
            <div className="text-white text-sm font-bold truncate leading-tight mb-1">{movie.title}</div>
            <div className="text-gray-300 text-[10px]">{movie.year || ''}</div>
            <span className="card-action card-watch-button mt-3 w-full py-2.5 font-bold text-xs rounded-lg text-center block">Watch</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/** Compact list-row search result. */
export function SearchListItem({ item }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(item);
  if (!visible) return null;
  return (
    <Link href={item.watch_url || '#'} className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 transition-colors reveal-card">
      <img src={item.poster_url || ''} alt="" onError={onPosterError} onLoad={onPosterLoad} className="w-10 h-14 object-cover rounded-md flex-shrink-0 bg-white/5" loading="lazy" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-white truncate">{item.title}</p>
        <p className="text-[11px] text-gray-500">{item.year || ''} · {item.media_type === 'tv' ? 'Series' : 'Movie'}</p>
      </div>
    </Link>
  );
}

/** Recommended-section info card. */
export function RecommendedCard({ item }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(item);
  const typeLabel = item.media_type === 'tv' ? 'Series' : 'Movie';
  if (!visible) return null;
  return (
    <Link href={item.watch_url || '#'} className="rec-card card-size-up glass-panel reveal-card">
      <div className="rec-card-poster"><img src={item.poster_url || ''} alt={item.title} onError={onPosterError} onLoad={onPosterLoad} loading="lazy" width="184" height="276" /></div>
      <div className="rec-card-body">
        <p className="rec-card-title">{item.title}</p>
        <div className="rec-card-meta">
          <span className="meta-pill font-mono">{item.year || ''}</span>
          <span className="meta-pill meta-pill--rating"><Icon name="star" className="w-3 h-3" /> {fmtRating(item.vote_average)}</span>
          {item.runtime ? <span className="meta-pill">{item.runtime}</span> : <span className="meta-pill">{typeLabel}</span>}
          {(item.genres || []).slice(0, 3).map((g) => <span key={g} className="meta-pill meta-pill--genre">{g}</span>)}
          {item.country && <span className="meta-pill meta-pill--country"><Icon name="globe" className="w-3 h-3" /> {item.country}</span>}
        </div>
      </div>
    </Link>
  );
}

/** Compact rank + thumbnail row for the Popular sidebar on the watch page. */
export function PopularItem({ item, rank }) {
  const [visible, onPosterError, onPosterLoad] = usePosterVisibility(item);
  if (!visible) return null;
  return (
    <Link href={item.watch_url || '#'} className="popular-item card-size-up reveal-card">
      <span className="popular-item-rank">{rank}</span>
      <div className="popular-item-thumb"><img src={item.poster_url || ''} alt={item.title} onError={onPosterError} onLoad={onPosterLoad} loading="lazy" width="80" height="120" /></div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white truncate">{item.title}</p>
        <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-500">
          <span className="flex items-center gap-1 text-yellow-400 font-semibold"><Icon name="star" className="w-2.5 h-2.5" /> {fmtRating(item.vote_average)}</span>
          <span>{item.year || ''}</span>
        </div>
      </div>
    </Link>
  );
}
