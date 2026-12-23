import { useCallback, useEffect, useRef, useState } from 'react';
import PageShell from '../components/PageShell';
import { GridCard } from '../components/Cards';
import Icon from '../lib/Icon';
import { Link } from '../lib/router';
import { get } from '../lib/api';
import usePageMeta from '../lib/usePageMeta';
import HeroBackground from '../components/HeroBackground';
import { isModernCatalogItem, isPosterResolutionSufficient } from '../lib/catalog';

const DEFAULT_DESC = 'Explore Chinese movies and discover your next favorite story.';
const URL_BASE = '/api/catalog?type=discover&media=movie&country=CN';

function ChinaHeroThumb({ item, onSelect }) {
  const [posterFailed, setPosterFailed] = useState(false);
  if (!isModernCatalogItem(item) || posterFailed) return null;
  return (
    <button type="button" onMouseEnter={() => onSelect(item)} className="hero-thumb flex-shrink-0 w-[70px] sm:w-[90px] cursor-pointer rounded-lg overflow-hidden border-2 border-transparent bg-black/50 backdrop-blur-md hover:border-orange-500 transition-all duration-300 group">
      <img src={item.poster_url} alt={item.title || ''} onError={() => setPosterFailed(true)} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) setPosterFailed(true); }} className="w-full h-full aspect-poster object-cover group-hover:scale-105 transition-transform duration-300" loading="lazy" />
    </button>
  );
}

export default function Chine() {
  usePageMeta('Chine — CineNova', 'Chinese movies on CineNova.');
  const [hero, setHero] = useState(null);
  const [thumbs, setThumbs] = useState([]);
  const [marquee, setMarquee] = useState([]);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const busy = useRef(false);

  useEffect(() => {
    get(`${URL_BASE}&page=1&limit=12`).then((res) => {
      const list = (res.data?.items || []).filter(isModernCatalogItem);
      if (!list.length) return;
      setHero(list[0]);
      setThumbs(list.slice(0, 6));
      setMarquee(list.map((item) => item.poster_url).filter(Boolean));
    }).catch((error) => {
      console.error('Chinese movie highlights failed to load:', error);
    });
  }, []);

  const load = useCallback((pg) => {
    if (busy.current) return;
    busy.current = true;
    get(`${URL_BASE}&page=${pg}&limit=24`).then((res) => {
      const data = res.data || {};
      const list = (data.items || []).filter(isModernCatalogItem);
      setTotalPages(data.total_pages || 1);
      setItems((previous) => (pg === 1 ? list : previous.concat(list)));
      setStatus(!list.length && pg === 1 ? 'empty' : 'ready');
    }).catch((error) => {
      console.error('Chinese movie catalog failed to load:', error);
      if (pg === 1) setStatus('error');
    }).finally(() => {
      busy.current = false;
    });
  }, []);

  useEffect(() => { load(1); }, [load]);

  const featured = hero;
  return (
    <PageShell activePage="chine" mediaType="movie">
      <section className="relative min-h-[61.2vh] lg:min-h-[69.7vh] flex items-end overflow-hidden catalog-hero" id="hero" aria-label="Chinese cinema hero">
        <HeroBackground imageUrl={featured?.backdrop_url}>
          <div className="absolute inset-0 catalog-hero-overlay z-10"></div>
        </HeroBackground>
        <div className="hero-poster-marquee absolute inset-0 z-[1]" aria-hidden="true">
          {[marquee, [...marquee].reverse()].map((sources, index) => (
            <div key={index} className={`hero-poster-row ${index ? 'hero-poster-row--two' : 'hero-poster-row--one'}`} id={index ? 'hero-posters-two' : 'hero-posters-one'}>
              {sources.concat(sources).map((src, posterIndex) => (
                <div className="hero-poster" key={posterIndex}>
                  <img src={src} alt="" onError={(event) => { event.currentTarget.style.visibility = 'hidden'; }} onLoad={(event) => { if (!isPosterResolutionSufficient(event.currentTarget)) event.currentTarget.style.visibility = 'hidden'; }} loading="lazy" width="342" height="513" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-20 pb-4 pt-16">
          <div id="hero-content" className="text-center max-w-4xl mx-auto animate-fade-in-up">
            <p className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-orange-300 mb-4"><span>🇨🇳</span> Chinese Cinema</p>
            <h1 id="hero-title" className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white leading-tight drop-shadow-2xl">{featured?.title || 'Chinese Movies'}</h1>
            <div className="flex flex-wrap justify-center gap-3 mt-3 text-sm text-gray-300 font-medium">
              <span id="hero-year" className="meta-pill font-mono">{featured?.year || ''}</span>
              <span id="hero-rating" className="meta-pill meta-pill--rating">{featured && <><Icon name="star" className="w-3 h-3 text-yellow-400" /> {Number(featured.vote_average || 0).toFixed(1)}</>}</span>
            </div>
            <p id="hero-desc" className="hero-description-clamp text-gray-200 mt-4 text-sm sm:text-base md:text-lg max-w-2xl mx-auto leading-relaxed drop-shadow-lg">{featured?.overview || DEFAULT_DESC}</p>
            <div className="flex flex-wrap justify-center gap-4 mt-6">
              <Link id="hero-watch-btn" href={featured?.watch_url || '#'} className="px-8 py-3 bg-gradient-to-r from-orange-500 to-orange-600 text-white font-bold rounded-full hover:shadow-xl hover:shadow-orange-500/40 hover:scale-105 transition-all duration-300">Watch Now</Link>
            </div>
          </div>
          <div className="mt-4 flex justify-center gap-3 overflow-x-auto hide-scrollbar pb-2 px-4" id="hero-thumbs">
            {thumbs.map((item) => (
              <ChinaHeroThumb key={item.id} item={item} onSelect={setHero} />
            ))}
          </div>
        </div>
      </section>

      <section className="reveal py-10 bg-black/40 backdrop-blur-sm relative z-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-6">
            <p className="text-orange-400 text-xs font-semibold uppercase tracking-[.18em]">Explore the collection</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-2">Chinese Movies</h2>
            <p className="text-gray-400 mt-2 max-w-xl mx-auto">Chinese movies only, presented in a clean premium grid.</p>
          </div>
          {status === 'loading' && <div id="china-loading" className="text-center text-gray-500 py-16">Loading Chinese movies…</div>}
          {(status === 'empty' || status === 'error') && (
            <div id="china-empty" className="text-center text-gray-500 py-16">{status === 'error' ? 'Unable to load Chinese movies right now. Please try again.' : 'No Chinese movies found.'}</div>
          )}
          {status !== 'loading' && (
            <div id="china-grid" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
              {items.map((item, index) => <GridCard key={`${item.id}-${index}`} item={item} />)}
            </div>
          )}
          {status === 'ready' && page < totalPages && (
            <div id="china-loader" className="flex justify-center py-8">
              <button id="china-load-more" type="button" onClick={() => { const next = page + 1; setPage(next); load(next); }} className="load-more-button px-5 py-2.5 transition">Load more</button>
            </div>
          )}
        </div>
      </section>
    </PageShell>
  );
}
