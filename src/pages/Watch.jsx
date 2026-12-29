import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PageShell from '../components/PageShell';
import { GridCard, PopularItem, SearchListItem } from '../components/Cards';
import Icon from '../lib/Icon';
import { Link, useNavigate, useSearchParams } from '../lib/router';
import { get, post } from '../lib/api';
import usePageMeta from '../lib/usePageMeta';
import { useAuth } from '../lib/auth';

const uniq = (list) => { const seen = {}; return list.filter((u) => u && !seen[u] && (seen[u] = true)); };
const isDirectVideo = (url) => /\/uploads\/videos\//i.test(url) || /\.(mp4|webm|m4v|mov)(?:[?#].*)?$/i.test(url);
const NOTICE_CLS = 'watch-notice mt-4 text-sm text-gray-400 bg-white/5 border border-white/10 rounded-xl px-4 py-3';
const PROGRESS_KEY = 'cinenova_watch_progress';
const ITEM_PROGRESS_PREFIX = 'cinenova_progress_';
const LAST_EP_PREFIX = 'cinenova_last_ep_';
const progressStorageKey = (userId) => `${PROGRESS_KEY}_user_${userId}`;
const itemProgressStorageKey = (id, episode) => `${ITEM_PROGRESS_PREFIX}${id}_ep_${episode || 1}`;
function readLastEpisode(id) {
  try {
    const episode = Number.parseInt(localStorage.getItem(`${LAST_EP_PREFIX}${id}`) || '1', 10);
    return Number.isSafeInteger(episode) && episode > 0 ? episode : 1;
  } catch (error) {
    console.warn('Could not read the last watched episode.', error);
    return 1;
  }
}
function readAutoplayPreference() {
  try { return localStorage.getItem('cinenova_autoplay_next') !== 'false'; }
  catch (error) { console.warn('Could not read the autoplay preference.', error); return true; }
}
function readProgress(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(stored) ? stored.filter((item) => item && item.id != null) : [];
  } catch (error) {
    console.warn('Could not read CineNova playback progress.', error);
    return [];
  }
}
const formatPlayerTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}` : `${minutes}:${String(remainder).padStart(2, '0')}`;
};
const newCommentId = () => globalThis.crypto?.randomUUID
  ? globalThis.crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
const formatCommentDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value || '')
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * The embedded player: native <video> for uploaded files, <iframe> for third-party embeds.
 * Shows a loading overlay, and after 9s offers "Try next server". Direct-video errors
 * automatically advance to the next source in the failover chain.
 */
function EmbedPlayer({ url, label, hasAlternative, onNext, onFatal, onEnded, onProgress, resumeAt, videoRef, onHud, onDownload, canDownload }) {
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [muted, setMuted] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const onNextRef = useRef(onNext);
  const timeoutRef = useRef(null);
  const controlsTimeoutRef = useRef(null);
  const lastTouch = useRef(null);
  onNextRef.current = onNext;
  useEffect(() => {
    setLoading(true); setSlow(false);
    timeoutRef.current = setTimeout(() => {
      setSlow(true);
      if (hasAlternative) onNextRef.current();
    }, 9000);
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [url, hasAlternative]);
  const ready = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setLoading(false);
  };
  const seekBy = (seconds) => {
    const video = videoRef?.current;
    if (!video) return;
    video.currentTime = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + seconds));
    setCurrentTime(video.currentTime);
    onHud?.(`${seconds > 0 ? '+' : ''}${seconds}s`);
  };
  const revealControls = () => {
    setControlsVisible(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (!videoRef?.current?.paused) {
      controlsTimeoutRef.current = setTimeout(() => setControlsVisible(false), 2800);
    }
  };
  const togglePlayback = () => {
    const video = videoRef?.current;
    if (!video) return;
    if (video.paused) video.play().catch((error) => console.warn('Could not resume video playback:', error));
    else video.pause();
    revealControls();
  };
  const toggleMute = () => {
    const video = videoRef?.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    revealControls();
  };
  const handleProgressChange = (event) => {
    const video = videoRef?.current;
    if (!video) return;
    video.currentTime = Number(event.target.value);
    setCurrentTime(video.currentTime);
    revealControls();
  };
  const cyclePlaybackRate = () => {
    const rates = [1, 1.25, 1.5, 2, 0.75];
    const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(nextRate);
    if (videoRef?.current) videoRef.current.playbackRate = nextRate;
    revealControls();
  };
  const toggleFullscreen = (event) => {
    const frame = event.currentTarget.closest('.player-frame');
    if (document.fullscreenElement) document.exitFullscreen?.().catch((error) => console.warn('Could not exit fullscreen:', error));
    else frame?.requestFullscreen?.().catch((error) => console.warn('Could not enter fullscreen:', error));
    revealControls();
  };
  const togglePictureInPicture = () => {
    const video = videoRef?.current;
    if (!video) return;
    if (document.pictureInPictureElement) document.exitPictureInPicture?.().catch((error) => console.warn('Could not exit picture-in-picture:', error));
    else video.requestPictureInPicture?.().catch((error) => console.warn('Could not enter picture-in-picture:', error));
    revealControls();
  };
  const handleDoubleClick = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    seekBy(event.clientX - bounds.left >= bounds.width / 2 ? 10 : -10);
  };
  const handleTouchEnd = (event) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const side = touch.clientX - bounds.left >= bounds.width / 2 ? 1 : -1;
    const now = Date.now();
    if (lastTouch.current && now - lastTouch.current.time < 350 && lastTouch.current.side === side) {
      event.preventDefault();
      lastTouch.current = null;
      seekBy(side * 10);
    } else lastTouch.current = { time: now, side };
  };
  const direct = isDirectVideo(url);
  return (
    <>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black z-10" data-player-loading>
          {slow ? (
            <div className="text-center px-6">
              <p className="text-sm text-gray-300">The player is taking longer than expected.</p>
              <p className="text-xs text-gray-500 mt-2">Switching servers usually fixes a temporary source problem.</p>
              {hasAlternative && <button type="button" onClick={onNext} className="mt-4 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400">Try next server</button>}
            </div>
          ) : (
            <div className="text-center">
              <div className="mx-auto h-9 w-9 rounded-full border-2 border-white/20 border-t-orange-500 animate-spin"></div>
              <p className="text-xs text-gray-400 mt-3">Loading player…</p>
            </div>
          )}
        </div>
      )}
      {direct ? (
        <div className="cn-player" onMouseMove={revealControls} onMouseLeave={() => { if (!videoRef?.current?.paused) setControlsVisible(false); }} onTouchStart={revealControls}>
          <video ref={videoRef} key={url} src={url} title={label || 'Full movie'} autoPlay playsInline preload="metadata" className="w-full h-full object-contain bg-black"
          onLoadedMetadata={(event) => { const video = event.currentTarget; if (resumeAt > 0) video.currentTime = resumeAt; setDuration(video.duration); setCurrentTime(video.currentTime); ready(); }}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
          onTimeUpdate={(event) => { setCurrentTime(event.currentTarget.currentTime); onProgress?.(event.currentTarget.currentTime, event.currentTarget.duration); }}
          onPlay={() => { setPlaying(true); revealControls(); }}
          onPause={(event) => { setPlaying(false); setControlsVisible(true); if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current); onProgress?.(event.currentTarget.currentTime, event.currentTarget.duration, true); }}
          onEnded={(event) => onEnded?.(event.currentTarget.duration)}
          onDoubleClick={handleDoubleClick} onTouchEnd={handleTouchEnd}
          onError={() => { setLoading(false); if (hasAlternative) onNext(); else onFatal(); }} />
          <div className={'cn-player-controls' + (controlsVisible || !playing ? ' is-visible' : '')} role="group" aria-label="Video controls" onClick={(event) => event.stopPropagation()}>
            <input className="cn-player-progress" type="range" min="0" max={duration || 1} step="0.1" value={Math.min(currentTime, duration || currentTime)} onChange={handleProgressChange}
              aria-label="Seek video" style={{ '--progress': `${duration ? (currentTime / duration) * 100 : 0}%` }} />
            <div className="cn-player-controls__main">
              <button type="button" className="cn-player-button" onClick={togglePlayback} aria-label={playing ? 'Pause' : 'Play'} title={playing ? 'Pause' : 'Play'}>
                <Icon name={playing ? 'pause' : 'play'} className="w-4 h-4" />
              </button>
              <button type="button" className="cn-player-button cn-player-volume" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>
                {muted ? <span className="cn-player-volume-off">×</span> : <Icon name="speaker" className="w-4 h-4" />}
              </button>
              <button type="button" className="cn-player-button cn-player-seek" onClick={() => seekBy(-10)} aria-label="Rewind 10 seconds" title="Rewind 10 seconds">
                <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 12a11 11 0 1 1-1 8M8 5v7H1" /><text x="16" y="19">10</text></svg>
              </button>
              <span className="cn-player-time" aria-live="off">{formatPlayerTime(currentTime)} <span>/</span> {formatPlayerTime(duration)}</span>
              <button type="button" className="cn-player-button cn-player-seek" onClick={() => seekBy(10)} aria-label="Forward 10 seconds" title="Forward 10 seconds">
                <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M24 12a11 11 0 1 0 1 8M24 5v7h7" /><text x="16" y="19">10</text></svg>
              </button>
              <button type="button" className="cn-player-button cn-player-more" aria-expanded={moreOpen} aria-controls="cn-player-extra" onClick={() => setMoreOpen((open) => !open)} aria-label="More video controls" title="More controls">
                <Icon name="dots" className="w-5 h-5" />
              </button>
            </div>
            <div id="cn-player-extra" className={'cn-player-controls__extra' + (moreOpen ? ' is-open' : '')}>
              <button type="button" className="cn-player-button cn-player-speed" onClick={cyclePlaybackRate} aria-label={`Playback speed ${playbackRate} times`} title={`Playback speed ${playbackRate}x`}>
                <Icon name="cog" className="w-4 h-4" /><span>{playbackRate}x</span>
              </button>
              {onDownload && <button type="button" className="cn-player-button" onClick={onDownload} disabled={!canDownload} aria-label="Download video" title={canDownload ? 'Download video' : 'Download unavailable'}><Icon name="download" className="w-4 h-4" /></button>}
              {document.pictureInPictureEnabled && <button type="button" className="cn-player-button" onClick={togglePictureInPicture} aria-label="Picture in picture" title="Picture in picture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4zM12 12h6v4h-6z" /></svg></button>}
              <button type="button" className="cn-player-button" onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" /></svg></button>
            </div>
          </div>
        </div>
      ) : (
        <iframe key={url} src={url} title={label || 'Full movie'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
          referrerPolicy="origin" allowFullScreen loading="eager" onLoad={ready} />
      )}
    </>
  );
}

export default function Watch() {
  const auth = useAuth();
  const params = useSearchParams();
  const navigate = useNavigate();
  const id = parseInt(params.get('id') || '0', 10);
  const mediaType = params.get('type') === 'tv' ? 'tv' : 'movie';
  const season = parseInt(params.get('season') || '1', 10);
  const explicitEpisode = params.has('ep') || params.has('episode');
  const episodeParam = params.get('ep') || params.get('episode');
  const episode = episodeParam ? Math.max(1, parseInt(episodeParam, 10) || 1) : readLastEpisode(id);

  const [data, setData] = useState(null);
  const [dubbedRecommendations, setDubbedRecommendations] = useState([]);
  const [dubbedRecommendationsStatus, setDubbedRecommendationsStatus] = useState('idle');
  const [selectedSeason, setSelectedSeason] = useState(season);
  const [popular, setPopular] = useState(null);
  const [tab, setTab] = useState('description');
  const [embed, setEmbed] = useState(null);          // { chain, index, label, nonce }
  const [mode, setMode] = useState('poster');         // poster | embed | trailer | still
  const [activeControl, setActiveControl] = useState(null);
  const [still, setStill] = useState('');
  const [activeItem, setActiveItem] = useState(0);    // active switcher row
  const [notice, setNotice] = useState('');
  const [caption, setCaption] = useState({ title: '', overview: '' });
  const [endPrompt, setEndPrompt] = useState(null);
  const [seasonDrawerOpen, setSeasonDrawerOpen] = useState(false);
  const [hud, setHud] = useState('');
  const scrollBody = useRef(null);
  const videoRef = useRef(null);
  const seasonDrawerRef = useRef(null);
  const seasonViewAllRef = useRef(null);
  const hudTimeout = useRef(null);
  const loadedTitleKey = useRef('');
  const pendingNextSeason = useRef(null);
  const lastProgressSavedAt = useRef(0);
  const [resumeAt, setResumeAt] = useState(0);
  const [autoPlayNext, setAutoPlayNext] = useState(readAutoplayPreference);

  usePageMeta(data ? `${data.title} — CineNova` : 'Watch — CineNova');

  useEffect(() => {
    if (!data?.is_agasobanuye) {
      setDubbedRecommendations([]);
      setDubbedRecommendationsStatus('idle');
      return undefined;
    }
    let active = true;
    setDubbedRecommendations([]);
    setDubbedRecommendationsStatus('loading');
    get('/api/catalog?type=agasobanuye')
      .then((response) => {
        if (!active) return;
        const items = (response.data?.rows || []).flatMap((row) => row.items || []);
        setDubbedRecommendations(items.filter((item) => (
          item.is_agasobanuye === true
          && item.media_type === mediaType
          && String(item.id) !== String(data.id)
          && item.watch_url
        )));
        setDubbedRecommendationsStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        console.error('Could not load dubbed recommendations:', error);
        setDubbedRecommendationsStatus('error');
      });
    return () => { active = false; };
  }, [data?.id, data?.is_agasobanuye, mediaType]);

  // Popular Movies sidebar (independent of the current title)
  useEffect(() => {
    setPopular(null);
    get(`/api/catalog?type=trending&media=${mediaType}&window=week&limit=9`)
      .then((r) => setPopular(((r.data && r.data.items) || []).filter((i) => Number(i.id) !== id).slice(0, 8)))
      .catch(() => setPopular(false));
  }, [mediaType, id]);

  const playEmbed = useCallback((url, label, fallback) => {
    if (!url) return;
    const chain = uniq([url, fallback]);
    const index = Math.min(1, chain.length - 1);
    setEmbed((e) => ({ chain, index, attempted: [index], label, nonce: ((e && e.nonce) || 0) + 1 }));
    setMode('embed');
    setCaption({ title: label || 'Now Playing', overview: 'Now playing' });
  }, []);

  const showHud = useCallback((message) => {
    setHud(message);
    window.clearTimeout(hudTimeout.current);
    hudTimeout.current = window.setTimeout(() => setHud(''), 1100);
  }, []);
  useEffect(() => () => window.clearTimeout(hudTimeout.current), []);

  useEffect(() => {
    if (mode !== 'embed' || !embed || !isDirectVideo(current)) return undefined;
    const onKeyDown = (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName))) return;
      const video = videoRef.current;
      if (!video) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const amount = event.key === 'ArrowLeft' ? -10 : 10;
        video.currentTime = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + amount));
        showHud(`${amount > 0 ? '+' : ''}${amount}s`);
      } else if (event.key === ' ' || event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const willPlay = video.paused;
        if (willPlay) video.play().catch((error) => console.warn('Could not resume video playback:', error));
        else video.pause();
        showHud(willPlay ? 'Playing' : 'Paused');
      } else if (event.key.toLowerCase() === 'm') {
        video.muted = !video.muted;
        showHud(video.muted ? 'Muted' : 'Sound on');
      } else if (event.key.toLowerCase() === 'f') {
        if (document.fullscreenElement) document.exitFullscreen().catch((error) => console.warn('Could not exit fullscreen:', error));
        else video.requestFullscreen?.().catch((error) => console.warn('Could not enter fullscreen:', error));
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [embed?.chain?.[embed.index], embed, mode, showHud]);

  // Load the title and season episodes; start with the first movie part when available.
  useEffect(() => {
    if (!id) return undefined;
    let cancelled = false;
    const titleKey = `${mediaType}:${id}`;
    const isNewTitle = loadedTitleKey.current !== titleKey;
    const requestSeason = isNewTitle ? season : selectedSeason;
    if (isNewTitle) {
      loadedTitleKey.current = titleKey;
      setSelectedSeason(requestSeason);
      setSeasonDrawerOpen(false);
      setData(null); setMode('poster'); setEmbed(null); setActiveControl(null); setActiveItem(0); setNotice(''); setTab('description'); setCaption({ title: '', overview: '' }); setEndPrompt(null);
    }
    get(`/api/watch?id=${id}&type=${mediaType}&season=${requestSeason}&ep=${episode}`).then((res) => {
      if (cancelled || !res.success) return;
      const d = res.data;
      setData(d);
      const requestedEpisodeIndex = d.episode_items?.findIndex((item) => item.kind === 'episode' && Number(item.episode_number) === episode) ?? -1;
      setActiveItem(requestedEpisodeIndex >= 0 ? requestedEpisodeIndex : 0);
      if (pendingNextSeason.current === requestSeason) {
        pendingNextSeason.current = null;
        const firstEpisode = (d.episode_items || []).find((item) => item.kind === 'episode');
        if (firstEpisode && firstEpisode.watch_url) {
          setActiveControl(null);
          playEmbed(firstEpisode.watch_url, `Episode ${firstEpisode.episode_number}: ${firstEpisode.name}`, firstEpisode.fallback_watch_url || '');
          setCaption({ title: `Episode ${firstEpisode.episode_number}: ${firstEpisode.name}`, overview: firstEpisode.overview || '' });
        }
      }
      if (isNewTitle) {
        const requestedEpisode = requestedEpisodeIndex >= 0 ? d.episode_items[requestedEpisodeIndex] : null;
        const firstMoviePartIndex = d.episode_items?.findIndex((item) => item.kind === 'movie_part' && item.url) ?? -1;
        if (mediaType === 'tv' && explicitEpisode && requestedEpisode?.watch_url) {
          setActiveControl(null);
          playEmbed(requestedEpisode.watch_url, `Episode ${requestedEpisode.episode_number}: ${requestedEpisode.name}`, requestedEpisode.fallback_watch_url || '');
          setCaption({ title: `Episode ${requestedEpisode.episode_number}: ${requestedEpisode.name}`, overview: requestedEpisode.overview || '' });
        } else if (mediaType === 'movie' && firstMoviePartIndex >= 0) {
          const firstMoviePart = d.episode_items[firstMoviePartIndex];
          setActiveItem(firstMoviePartIndex);
          setActiveControl('full');
          setNotice('');
          playEmbed(firstMoviePart.url, firstMoviePart.label || 'Part A', firstMoviePart.fallback_url || '');
        } else if (d.trailer_key) {
          setMode('trailer');
          setActiveControl('trailer');
          setNotice('');
          setCaption({ title: 'Trailer', overview: '' });
        } else {
          setMode('poster');
          setActiveControl(null);
          setNotice('trailer-notice');
          setCaption({ title: d.title, overview: '' });
        }
      }
    }).catch((error) => {
      if (!cancelled) console.error('Watch title failed to load:', error);
    });
    return () => { cancelled = true; };
  }, [id, mediaType, season, episode, explicitEpisode, selectedSeason, playEmbed]);

  useEffect(() => { if (scrollBody.current) scrollBody.current.scrollTop = 0; }, [tab]);
  useEffect(() => {
    if (!seasonDrawerOpen) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (seasonDrawerRef.current?.contains(event.target) || seasonViewAllRef.current?.contains(event.target)) return;
      setSeasonDrawerOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSeasonDrawerOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [seasonDrawerOpen]);
  useEffect(() => {
    if (!endPrompt) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setEndPrompt(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [endPrompt]);

  const items = (data && data.episode_items) || [];
  const first = items[0];
  const movieParts = mediaType === 'movie' ? items.filter((item) => item.kind === 'movie_part') : [];
  const activeEmbedItem = first && (first.kind === 'embed' || first.kind === 'movie_part') ? items[activeItem] : null;
  const downloadUrl = (activeEmbedItem && activeEmbedItem.download_url) || (data && data.download_url) || '';
  const seasons = useMemo(() => {
    if (mediaType !== 'tv' || !data || data.is_agasobanuye) return [];
    const listed = (data.seasons || []).filter((item) => item.season_number > 0);
    if (listed.length) return listed;
    return Array.from({ length: Number(data.number_of_seasons) || 0 }, (_, i) => ({ season_number: i + 1, name: `Season ${i + 1}` }));
  }, [data, mediaType]);

  const activeEpisodeNumber = mediaType === 'tv'
    ? Number((items[activeItem] && items[activeItem].episode_number) || episode)
    : 0;
  const currentSeasonNumber = mediaType === 'tv' ? selectedSeason : 0;
  const recommendations = useMemo(() => (
    data?.is_agasobanuye ? dubbedRecommendations : (data?.similar || [])
  ), [data?.is_agasobanuye, data?.similar, dubbedRecommendations]);
  const currentWatchUrl = `watch.html?id=${encodeURIComponent(id)}&type=${mediaType}`
    + (mediaType === 'tv' ? `&season=${currentSeasonNumber}&ep=${activeEpisodeNumber}` : '');
  const currentProgressKey = auth.authenticated && auth.user ? progressStorageKey(auth.user.id) : PROGRESS_KEY;

  const savePlaybackProgress = useCallback((position, duration, force = false) => {
    if (!data || !Number.isFinite(position) || position <= 0 || !Number.isFinite(duration) || duration <= 0) return;
    const now = Date.now();
    if (!force && now - lastProgressSavedAt.current < 15000) return;
    lastProgressSavedAt.current = now;
    const record = {
      id, media_type: mediaType, title: data.title, poster_url: data.poster_url,
      watch_url: currentWatchUrl, season_number: currentSeasonNumber, episode_number: activeEpisodeNumber,
      position_seconds: Math.min(position, duration), duration_seconds: duration,
    };
    const matches = (item) => String(item.id) === String(id)
      && (item.media_type || 'movie') === mediaType
      && Number(item.season_number || 0) === currentSeasonNumber
      && Number(item.episode_number || 0) === activeEpisodeNumber;
    const completed = duration - position < 10 || position / duration >= 0.95;
    const existing = readProgress(currentProgressKey);
    const next = completed
      ? existing.filter((item) => !matches(item))
      : [record, ...existing.filter((item) => !matches(item))].slice(0, 100);
    try { localStorage.setItem(currentProgressKey, JSON.stringify(next)); }
    catch (error) { console.warn('Could not save playback progress on this device.', error); }
    try {
      const itemKey = itemProgressStorageKey(id, activeEpisodeNumber);
      if (completed) localStorage.removeItem(itemKey);
      else localStorage.setItem(itemKey, JSON.stringify(record));
      if (mediaType === 'tv' && activeEpisodeNumber > 0) {
        localStorage.setItem(`${LAST_EP_PREFIX}${id}`, String(activeEpisodeNumber));
      }
    } catch (error) { console.warn('Could not save item playback progress on this device.', error); }
    if (!auth.authenticated) return;
    const request = completed
      ? post('/api/watch-progress', {
        action: 'complete', media_type: mediaType, item_id: String(id),
        season_number: currentSeasonNumber, episode_number: activeEpisodeNumber,
      })
      : post('/api/watch-progress', { action: 'save', progress: JSON.stringify(record) });
    request.catch((error) => console.warn('Could not sync playback progress to the account.', error));
  }, [
    data, id, mediaType, currentWatchUrl, currentSeasonNumber, activeEpisodeNumber,
    currentProgressKey, auth.authenticated,
  ]);

  useEffect(() => {
    if (!data) return undefined;
    let active = true;
    const matches = (item) => String(item.id) === String(id)
      && (item.media_type || 'movie') === mediaType
      && Number(item.season_number || 0) === currentSeasonNumber
      && Number(item.episode_number || 0) === activeEpisodeNumber;
    const local = readProgress(currentProgressKey).find(matches);
    setResumeAt(Number(local && local.position_seconds) || 0);
    if (!auth.authenticated) return () => { active = false; };

    const loadProgress = async () => {
      try {
        const guests = readProgress(PROGRESS_KEY);
        if (guests.length) {
          await post('/api/watch-progress', { action: 'sync', items: JSON.stringify(guests) });
          localStorage.removeItem(PROGRESS_KEY);
        }
        const response = await get('/api/watch-progress');
        const saved = (response.data.items || []).find(matches);
        if (!active || !saved) return;
        const position = Number(saved.position_seconds) || 0;
        setResumeAt(position);
        const all = response.data.items || [];
        localStorage.setItem(currentProgressKey, JSON.stringify(all));
      } catch (error) {
        console.warn('Could not load account playback progress.', error);
      }
    };
    loadProgress();
    return () => { active = false; };
  }, [
    data, id, mediaType, currentSeasonNumber, activeEpisodeNumber, currentProgressKey, auth.authenticated,
  ]);

  const playTrailer = () => {
    setActiveControl('trailer');
    if (!data || !data.trailer_key) { setNotice('trailer-notice'); return; }
    setNotice(''); setMode('trailer'); setCaption({ title: 'Trailer', overview: '' });
  };
  const watchFull = () => {
    const selectedPartIndex = movieParts.length ? activeItem : 0;
    const f = movieParts.length ? movieParts[selectedPartIndex] : items[0];
    const url = (f && (f.kind === 'embed' || f.kind === 'movie_part' ? f.url : f.kind === 'episode' ? f.watch_url : '')) || (data && data.vidsrc_url) || '';
    if (url) {
      setActiveControl('full');
      setNotice(''); setActiveItem(selectedPartIndex);
      const fallback = f?.fallback_watch_url || f?.fallback_url || (!f ? data?.vidsrc_urls?.[1] : '');
      playEmbed(url, mediaType === 'movie' ? (f?.label || 'Full Movie') : `Episode ${f?.episode_number || episode}`, fallback);
    } else setNotice('full-movie-notice');
  };
  const download = () => {
    if (!downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl; a.download = ''; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  };

  const clickEmbedItem = (it, i) => { setActiveControl(null); setActiveItem(i); playEmbed(it.url, it.label, it.fallback_url || ''); };
  const clickMoviePart = (part, i) => {
    setActiveControl('full');
    setNotice('');
    setActiveItem(i);
    playEmbed(part.url, part.label, part.fallback_url || '');
  };
  const clickEpisode = (ep, i) => {
    setEndPrompt(null);
    setActiveControl(null);
    setActiveItem(i);
    setResumeAt(0);
    lastProgressSavedAt.current = 0;
    try { localStorage.setItem(`${LAST_EP_PREFIX}${id}`, String(ep.episode_number)); }
    catch (error) { console.warn('Could not save the last watched episode.', error); }
    navigate(`watch.html?id=${encodeURIComponent(id)}&type=tv&season=${selectedSeason}&ep=${ep.episode_number}`, { replace: true });
    const title = `Episode ${ep.episode_number}: ${ep.name}`;
    if (ep.watch_url) playEmbed(ep.watch_url, title || 'Episode', ep.fallback_watch_url || '');
    else if (ep.still_url || data.player_image) { setStill(ep.still_url || data.player_image); setMode('still'); }
    setCaption({ title, overview: ep.overview || '' });
  };

  const shareTitle = async () => {
    if (!data) return;
    const url = new URL(currentWatchUrl, window.location.origin).toString();
    try {
      if (navigator.share) await navigator.share({ title: data.title, text: `Watch ${data.title} on CineNova`, url });
      else {
        await navigator.clipboard.writeText(url);
        auth.notify('Watch link copied.');
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Could not share this title:', error);
      auth.notify('Could not share this title.', 'error');
    }
  };

  const handlePlaybackEnded = (duration) => {
    const formatTime = (seconds) => {
      if (!Number.isFinite(seconds) || seconds < 0) return '—:—';
      const value = Math.floor(seconds);
      return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
    };
    const base = { duration: formatTime(duration) };
    if (mediaType === 'tv') {
      const nextEpisode = items[activeItem + 1];
      if (nextEpisode && nextEpisode.kind === 'episode') {
        if (autoPlayNext) {
          clickEpisode(nextEpisode, activeItem + 1);
          return;
        }
        const title = `Episode ${nextEpisode.episode_number}: ${nextEpisode.name}`;
        setEndPrompt({
          ...base, heading: 'Continue the series?', kicker: 'NEXT EPISODE', title,
          continueLabel: 'Next Episode',
          onContinue: () => clickEpisode(nextEpisode, activeItem + 1),
        });
        return;
      }
      const nextSeason = seasons.find((item) => item.season_number > selectedSeason);
      if (nextSeason) {
        setEndPrompt({
          ...base, heading: 'Continue the series?', kicker: 'NEXT SEASON', title: nextSeason.name || `Season ${nextSeason.season_number}`,
          continueLabel: 'Next Season',
          onContinue: () => {
            setEndPrompt(null);
            pendingNextSeason.current = nextSeason.season_number;
            setSelectedSeason(nextSeason.season_number);
            setActiveItem(0);
          },
        });
        return;
      }
    }

    const recommended = recommendations.find((item) => item.watch_url && item.media_type === mediaType);
    if (recommended) {
      const label = mediaType === 'tv' ? 'Series' : 'Movie';
      setEndPrompt({
        ...base, heading: 'Ready for another story?', kicker: `UP NEXT · ${label.toUpperCase()}`, title: recommended.title,
        continueLabel: `Next ${label}`,
        onContinue: () => {
          setEndPrompt(null);
          navigate(recommended.watch_url);
        },
      });
    } else {
      setEndPrompt({
        ...base, heading: 'You have reached the end', kicker: 'PLAYBACK COMPLETE', title: 'Choose another title from your recommendations.',
        continueLabel: 'Browse titles',
        onContinue: () => {
          setEndPrompt(null);
          navigate(data?.browse_href || 'movies.html');
        },
      });
    }
  };

  const goNext = () => {
    if (!embed) return;
    const nextIndex = embed.chain.findIndex((_, index) => !embed.attempted.includes(index));
    if (nextIndex < 0) {
      setNotice('download-notice');
      return;
    }
    setEmbed((currentEmbed) => currentEmbed
      ? { ...currentEmbed, index: nextIndex, attempted: [...currentEmbed.attempted, nextIndex], nonce: currentEmbed.nonce + 1 }
      : currentEmbed);
  };
  const pickServer = (i) => {
    setActiveControl(null);
    setMode('embed');
    setEmbed((e) => (e ? { ...e, index: i, attempted: [i], nonce: e.nonce + 1 } : e));
  };

  // ---- Comments (localStorage, per title) ----
  const commentsKey = (data && data.comments_key) || 'cinenova_comments_demo';
  const [comments, setComments] = useState([]);
  const [cName, setCName] = useState('');
  const [cText, setCText] = useState('');
  useEffect(() => {
    if (!data) return undefined;
    let active = true;
    let local = [];
    try {
      const raw = localStorage.getItem(commentsKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        local = parsed.filter((item) => item && typeof item.text === 'string').map((item) => ({
          client_id: item.client_id || newCommentId(),
          name: String(item.name || 'Guest').trim().slice(0, 40) || 'Guest',
          text: item.text.trim().slice(0, 600),
          date: item.date || new Date().toISOString(),
        }));
      }
    } catch (error) {
      console.warn('Could not read local comments for this title.', error);
    }
    setComments(local);

    const loadComments = async () => {
      try {
        for (let index = 0; index < local.length; index += 100) {
          await post('/api/comments', {
            action: 'sync', type: mediaType, id: String(id),
            comments: JSON.stringify(local.slice(index, index + 100)),
          });
        }
        const response = await get(`/api/comments?type=${mediaType}&id=${encodeURIComponent(id)}`);
        const remote = response.data.comments || [];
        if (!active) return;
        setComments(remote);
        localStorage.setItem(commentsKey, JSON.stringify(remote));
      } catch (error) {
        console.warn('Could not sync or load comments from the server.', error);
      }
    };
    loadComments();
    return () => { active = false; };
  }, [commentsKey, data, id, mediaType]);
  const postComment = async (e) => {
    e.preventDefault();
    const text = cText.trim(); if (!text) return;
    const comment = {
      client_id: newCommentId(), name: (cName || 'Guest').trim().slice(0, 40) || 'Guest',
      text: text.slice(0, 600), date: new Date().toISOString(),
    };
    const next = [comment, ...comments];
    setComments(next);
    try { localStorage.setItem(commentsKey, JSON.stringify(next)); } catch { /* ignore */ }
    setCText('');
    try {
      const response = await post('/api/comments', {
        action: 'sync', type: mediaType, id: String(id), comments: JSON.stringify([comment]),
      });
      setComments(response.data.comments || next);
      localStorage.setItem(commentsKey, JSON.stringify(response.data.comments || next));
    } catch (error) {
      console.warn('Could not save comment to the server; it remains on this device.', error);
    }
  };
  const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const renderComment = (comment, depth = 0) => (
    <div key={comment.client_id} className={`comment-item flex gap-3 py-4 border-b border-white/5 last:border-b-0${comment.sender === 'admin' ? ' is-admin-reply' : ''}`}
      style={depth ? { marginLeft: `${Math.min(depth, 3) * 1.25}rem` } : undefined}>
      <div className="comment-avatar h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold text-black flex-shrink-0">{initials(comment.name)}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white">{comment.sender === 'admin' ? 'CineNova Admin' : comment.name}</span>
          {comment.sender === 'admin' && <span className="text-[10px] text-orange-300">ADMIN REPLY</span>}
          <span className="text-[11px] text-gray-500">{formatCommentDate(comment.date)}</span>
        </div>
        <p className="text-sm text-gray-300 mt-1 leading-relaxed break-words">{comment.text}</p>
        {(comment.replies || []).map((reply) => renderComment(reply, depth + 1))}
      </div>
    </div>
  );

  // ---- Top search ----
  const [q, setQ] = useState('');
  const [sResults, setSResults] = useState(null);
  const [sLoading, setSLoading] = useState(false);
  const [sOpen, setSOpen] = useState(false);
  const sWrap = useRef(null);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setSOpen(false); return undefined; }
    setSOpen(true); setSLoading(true);
    const timer = setTimeout(() => {
      get('/api/catalog?type=search&q=' + encodeURIComponent(t)).then((r) => { setSResults((r.data && r.data.items) || []); setSLoading(false); }).catch(() => setSLoading(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [q]);
  useEffect(() => {
    const onClick = (e) => { if (sWrap.current && !sWrap.current.contains(e.target)) setSOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setSOpen(false); };
    document.addEventListener('click', onClick); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, []);

  const current = embed ? embed.chain[embed.index] : null;
  const hasAlt = !!embed && embed.chain.length > 1;
  const badge = useMemo(() => {
    if (!data) return '';
    let t = data.title + (data.year ? ' ' + data.year : '');
    if (mediaType === 'tv') t += ' · S' + String(data.season || season).padStart(2, '0') + ' E' + String(data.episode || episode).padStart(2, '0');
    return t;
  }, [data, mediaType, season, episode]);

  const TABS = [['description', 'info', 'Description'], ['cast', 'user', 'Cast'], ['comments', 'comment', 'Comments'], ['owner', 'star', 'Site Owner']];
  const panel = (name) => 'watch-tab-panel' + (tab === name ? '' : ' hidden');

  return (
    <PageShell bodyClass="cinematic-page watch-cinematic" activePage={mediaType === 'tv' ? 'series' : 'movies'} mediaType={mediaType} hideHeaderSearch mainClass="watch-page">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-16">
        {!id ? <div className="text-center text-gray-400 py-20">Title not found.</div> : (
          <>
            {/* ============ TITLE STRIP ============ */}
            <div className="reveal mb-7 relative z-30">
              <div className="flex items-start justify-between gap-4 mb-4">
                <Link href={data ? data.browse_href : 'movies.html'} id="back-link" className="back-button">
                  <span className="back-button-icon"><span><Icon name="chevron" className="w-4 h-4 rotate-180" /></span></span> <span id="back-label">Back to {data ? data.browse_label : 'Movies'}</span>
                </Link>
                <div className="relative w-full max-w-[190px] sm:max-w-[240px] flex-shrink-0" id="watch-search-wrap" ref={sWrap}>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"><Icon name="search" className="w-4 h-4" /></span>
                    <input type="text" id="watch-search-input" autoComplete="off" placeholder="Search movies & series…" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => { if (q.trim().length >= 2) setSOpen(true); }}
                      className="w-full bg-white/5 border border-white/10 rounded-full pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500/50 focus:bg-white/10 transition-colors" />
                    <svg id="watch-search-loader" className={(sLoading ? '' : 'hidden ') + 'absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-orange-400 animate-spin'} viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path></svg>
                  </div>
                  <div id="watch-search-dropdown" className={(sOpen ? '' : 'hidden ') + 'absolute right-0 mt-2 w-[85vw] max-w-[340px] max-h-[420px] overflow-y-auto hide-scrollbar bg-black/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl z-50 p-2'}>
                    {sResults && (sResults.length
                      ? sResults.map((item) => <SearchListItem key={item.media_type + item.id} item={item} />)
                      : <div className="flex flex-col items-center justify-center text-center py-8 px-3"><p className="text-gray-400 text-xs">No movies found. Try a different title.</p></div>)}
                  </div>
                </div>
              </div>
              <div className="glass-panel rounded-2xl p-5 sm:p-6 watch-title-card">
                <h1 id="watch-title" className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">{data && data.title}</h1>
                <div id="watch-meta" className="flex flex-wrap items-center gap-2 mt-3 text-xs">
                  {data && <>
                    <span className="meta-pill font-mono">{data.year}</span>
                    <span className="meta-pill meta-pill--rating"><Icon name="star" className="w-3 h-3" /> {data.vote_average}</span>
                    {data.runtime && <span className="meta-pill">{data.runtime}</span>}
                    {(data.genres || []).map((g) => <span key={g} className="meta-pill meta-pill--genre">{g}</span>)}
                    {data.country && <span className="meta-pill meta-pill--country"><Icon name="globe" className="w-3 h-3" /> {data.country}</span>}
                  </>}
                </div>
              </div>
            </div>

            {/* ============ SECTION 1 — PLAYER + EPISODES/PARTS ============ */}
            <section className="watch-section watch-section--player reveal glass-panel rounded-3xl p-4 sm:p-6 lg:p-8">
              <div>
                <div id="player-frame" className="player-frame">
                  {mode === 'poster' && (
                    <>
                      <img id="player-poster-img" src={(data && (data.player_image || data.backdrop_url || data.poster_url)) || ''} alt="" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/35"></div>
                      <div id="player-caption-badge" className={'player-caption-badge' + (data ? '' : ' hidden')}>{badge}</div>
                      <button type="button" onClick={playTrailer} className="player-play-btn absolute inset-0 m-auto h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 flex items-center justify-center shadow-2xl shadow-orange-500/40" aria-label="Play trailer">
                        <svg className="w-7 h-7 sm:w-8 sm:h-8 text-white ml-1" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>
                      </button>
                    </>
                  )}
                  {mode === 'embed' && embed && (
                    <EmbedPlayer key={embed.nonce} url={current} label={embed.label} hasAlternative={embed.chain.some((_, index) => !embed.attempted.includes(index))} onNext={goNext} onFatal={() => setNotice('download-notice')} onEnded={(duration) => { savePlaybackProgress(duration, duration, true); handlePlaybackEnded(duration); }} onProgress={savePlaybackProgress} resumeAt={resumeAt} videoRef={videoRef} onHud={showHud} onDownload={download} canDownload={!!downloadUrl} />
                  )}
                  {mode === 'embed' && hud && <div className="watch-player-hud" aria-live="polite">{hud}</div>}
                  {mode === 'trailer' && data && (
                    <iframe src={`https://www.youtube.com/embed/${encodeURIComponent(data.trailer_key)}?autoplay=1&rel=0&playsinline=1`} title="Trailer" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="eager" />
                  )}
                  {mode === 'still' && <img src={still} alt="" className="w-full h-full object-cover" />}
                  {endPrompt && (
                    <div className="playback-end-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEndPrompt(null); }}>
                      <section className="playback-end-modal" role="dialog" aria-modal="true" aria-labelledby="playback-end-heading">
                        <p className="playback-end-kicker">{endPrompt.kicker}</p>
                        <h2 id="playback-end-heading">{endPrompt.heading}</h2>
                        <p className="playback-end-title">{endPrompt.title}</p>
                        <div className="playback-end-progress" aria-label="Playback complete"><span /></div>
                        <div className="playback-end-time"><span>Playback complete</span><span>{endPrompt.duration}</span></div>
                        <div className="playback-end-actions">
                          <button type="button" className="playback-end-continue" autoFocus onClick={endPrompt.onContinue}>
                            <Icon name="play" className="w-4 h-4" /> {endPrompt.continueLabel}
                          </button>
                          <button type="button" className="playback-end-dismiss" onClick={() => setEndPrompt(null)}>Not now</button>
                        </div>
                      </section>
                    </div>
                  )}
                </div>

                <div className="mt-4 min-h-[2.5rem]">
                  <p id="player-caption-title" className="text-sm font-semibold text-white">{caption.title}</p>
                  <p id="player-caption-overview" className="text-xs text-gray-400 mt-0.5 leading-relaxed">{caption.overview}</p>
                </div>

                {movieParts.length > 1 && (
                  <div className="movie-part-selector" role="group" aria-label="Select movie part">
                    <span className="movie-part-selector__label">Parts:</span>
                    <div className="movie-part-selector__scroll">
                      {movieParts.map((part, index) => {
                        const label = part.label || (index < 26 ? `Part ${String.fromCharCode(65 + index)}` : `Part ${index + 1}`);
                        return (
                          <button key={`${part.label}-${part.url}`} type="button" aria-pressed={activeItem === index}
                            onClick={() => clickMoviePart(part, index)}
                            className={'movie-part-button' + (activeItem === index ? ' is-active' : '')}>
                            <Icon name="play" className="w-3 h-3" /> {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="watch-control-row mt-4 pt-4 border-t border-white/5" role="group" aria-label="Playback controls">
                  {hasAlt && (
                    <div id="player-servers" className="watch-control-servers" role="group" aria-label="Choose a player server">
                      <span className="sr-only">Choose a player server</span>
                      {embed.chain.map((u, i) => (
                        <button key={u} type="button" aria-pressed={i === embed.index} className={'player-server-btn' + (i === embed.index ? ' is-active' : '')} onClick={() => pickServer(i)}>Server {i + 1}</button>
                      ))}
                    </div>
                  )}
                  <button type="button" aria-pressed={activeControl === 'trailer'} onClick={playTrailer} className={'watch-control-button px-6 py-3 rounded-full text-sm font-semibold flex items-center gap-2' + (activeControl === 'trailer' ? ' is-active' : '')} id="btn-trailer"><Icon name="play" className="w-4 h-4" /> Watch Trailer</button>
                  <button type="button" aria-pressed={activeControl === 'full'} onClick={watchFull} className={'watch-control-button px-6 py-3 rounded-full text-sm font-semibold flex items-center gap-2' + (activeControl === 'full' ? ' is-active' : '')} id="btn-watch-full"><Icon name="film" className="w-4 h-4" /> {data && data.watch_full_label}</button>
                  <button type="button" onClick={shareTitle} disabled={!data} className="btn-ghost px-6 py-3 rounded-full text-sm font-semibold flex items-center gap-2" aria-label="Share this title"><Icon name="copy" className="w-4 h-4" /> Share</button>
                  <button type="button" onClick={download} disabled={!downloadUrl} title={downloadUrl ? 'Download this video' : ''} aria-hidden={downloadUrl ? 'false' : 'true'}
                    className={'btn-ghost px-6 py-3 rounded-full text-sm font-semibold flex items-center gap-2' + (downloadUrl ? '' : ' hidden')} id="btn-download"><Icon name="download" className="w-4 h-4" /> Download</button>
                </div>

                <div aria-live="polite">
                  <p id="trailer-notice" className={NOTICE_CLS + (notice === 'trailer-notice' ? '' : ' hidden')}>No official trailer is on file for this title yet.</p>
                  <p id="full-movie-notice" className={NOTICE_CLS + (notice === 'full-movie-notice' ? '' : ' hidden')}>Full playback is temporarily unavailable for this title. The external player may be unavailable.</p>
                  <p id="download-notice" className={NOTICE_CLS + (notice === 'download-notice' ? '' : ' hidden')}>This title does not have a downloadable video file. Download is available when the site owner provides a direct video file (such as an uploaded MP4 or an authorized direct video URL).</p>
                </div>
              </div>

              <div className={'rounded-2xl bg-black/30 border border-white/5 p-5' + (seasons.length ? ' watch-episodes-card--series' : ' watch-episodes-card--movie')}>
                {seasons.length > 0 && (
                  <div id="season-selector" className="mb-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h2 className="text-xs font-bold uppercase tracking-wide text-white/80">Seasons</h2>
                      <button ref={seasonViewAllRef} type="button" className="watch-season-view-all"
                        aria-expanded={seasonDrawerOpen} aria-controls="watch-season-drawer"
                        onClick={() => setSeasonDrawerOpen(true)}>View All</button>
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a season">
                      {seasons.map((item) => (
                        <button key={item.season_number} type="button" aria-pressed={selectedSeason === item.season_number}
                          onClick={() => { setSelectedSeason(item.season_number); setActiveItem(0); }}
                          className={'season-button' + (selectedSeason === item.season_number ? ' is-active' : '')}>
                          S{item.season_number}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="switcher-heading" className="text-xs font-bold uppercase tracking-wide text-white/80">
                    {data && (mediaType === 'movie' && movieParts.length > 1 ? 'Movie Parts' : data.switcher_heading)}
                  </h2>
                  {mediaType === 'tv' && (
                    <label className="flex items-center gap-2 text-[11px] text-gray-400">
                      <input type="checkbox" checked={autoPlayNext} onChange={(event) => {
                        const enabled = event.target.checked;
                        setAutoPlayNext(enabled);
                        try { localStorage.setItem('cinenova_autoplay_next', String(enabled)); }
                        catch (error) { console.warn('Could not save the autoplay preference.', error); }
                      }} />
                      Autoplay next episode
                    </label>
                  )}
                </div>
                <div id="switcher-list" className="flex flex-col gap-1 max-h-[440px] overflow-y-auto hide-scrollbar pr-1">
                  {data && !items.length && (
                    <div className="episode-item is-active cursor-default">
                      <div className="episode-thumb !w-11 !h-16 rounded-md"><img src={data.poster_url} alt="" loading="lazy" /></div>
                      <div><p className="text-xs font-semibold text-white">Feature Presentation</p><p className="text-[11px] text-gray-500">Standalone film · Full length</p></div>
                    </div>
                  )}
                  {data && first && first.kind === 'movie_part' && (
                    <p className="rounded-xl border border-white/5 bg-white/[.03] px-3 py-4 text-xs text-gray-400">
                      Choose a part using the buttons beneath the player.
                    </p>
                  )}
                  {data && first && first.kind === 'embed' && items.map((it, i) => (
                  <button type="button" key={it.url + i} aria-pressed={i === activeItem} onClick={() => clickEmbedItem(it, i)} className={'episode-item w-full ' + (i === activeItem ? 'is-active' : '')}>
                      <div className="episode-thumb !w-11 !h-16 rounded-md"><img src={data.player_image} alt="" loading="lazy" /></div>
                      <div className="text-left min-w-0"><p className="text-xs font-semibold text-white truncate">{it.label}</p><p className="text-[11px] text-gray-500 truncate">{data.title}</p></div>
                    </button>
                  ))}
                  {data && first && first.kind === 'episode' && items.map((ep, i) => (
                  <button type="button" key={ep.episode_number} aria-pressed={i === activeItem} onClick={() => clickEpisode(ep, i)} className={'episode-item w-full ' + (i === activeItem ? 'is-active' : '')}>
                      <div className="episode-thumb">{ep.still_url ? <img src={ep.still_url} alt="" loading="lazy" /> : <div className="h-full w-full flex items-center justify-center"><Icon name="film" className="w-4 h-4 text-white/25" /></div>}</div>
                      <div className="text-left min-w-0"><p className="text-xs font-semibold text-white truncate">Ep {ep.episode_number} · {ep.name}</p><p className="text-[11px] text-gray-500 truncate">{ep.overview}</p></div>
                    </button>
                  ))}
                  {data && first && first.kind === 'part' && items.map((p) => (
                    <Link key={p.id} href={p.watch_url} className={'episode-item ' + (p.is_current ? 'is-active' : '')}>
                      <div className="episode-thumb !w-11 !h-16 rounded-md"><img src={p.poster_url} alt="" loading="lazy" /></div>
                      <div className="min-w-0"><p className="text-xs font-semibold text-white truncate">{p.title}</p><p className="text-[11px] text-gray-500">{p.year}{p.is_current ? ' · Now Viewing' : ''}</p></div>
                    </Link>
                  ))}
                </div>
                {seasons.length > 0 && (
                  <div ref={seasonDrawerRef} id="watch-season-drawer" className={'watch-season-drawer' + (seasonDrawerOpen ? ' is-open' : '')}
                    aria-hidden={!seasonDrawerOpen}>
                    <div className="watch-season-drawer__heading">
                      <h2 className="text-sm font-bold text-white">All Episodes</h2>
                      <button type="button" className="watch-season-drawer__close" aria-label="Close seasons and episodes"
                        onClick={() => setSeasonDrawerOpen(false)}><Icon name="close" className="h-4 w-4" /></button>
                    </div>
                    <div className="watch-season-drawer__seasons" role="group" aria-label="Choose a season">
                      {seasons.map((item) => (
                        <button key={item.season_number} type="button" aria-pressed={selectedSeason === item.season_number}
                          onClick={() => { setSelectedSeason(item.season_number); setActiveItem(0); }}
                          className={'season-button' + (selectedSeason === item.season_number ? ' is-active' : '')}>
                          S{item.season_number}
                        </button>
                      ))}
                    </div>
                    <div className="watch-season-drawer__episodes cn-scroll">
                      {items.map((ep, index) => ep.kind === 'episode' && (
                        <button type="button" key={ep.episode_number} aria-pressed={index === activeItem}
                          onClick={() => clickEpisode(ep, index)}
                          className={'episode-item w-full ' + (index === activeItem ? 'is-active' : '')}>
                          <div className="episode-thumb">
                            {ep.still_url
                              ? <img src={ep.still_url} alt="" loading="lazy" />
                              : <div className="h-full w-full flex items-center justify-center"><Icon name="film" className="w-4 h-4 text-white/25" /></div>}
                          </div>
                          <div className="text-left min-w-0">
                            <p className="text-xs font-semibold text-white truncate">Ep {ep.episode_number} · {ep.name}</p>
                            <p className="text-[11px] text-gray-500 truncate">{ep.overview}</p>
                          </div>
                        </button>
                      ))}
                      {items.every((item) => item.kind !== 'episode') && (
                        <p className="px-3 py-5 text-xs text-gray-400">No episodes are available for this season.</p>
                      )}
                    </div>
                  </div>
                )}
                {data && (
                  <div className="watch-version-switch">
                    <p className="watch-version-switch__label">Available version</p>
                    <button type="button" className="watch-version-switch__button"
                      disabled={!data.counterpart_watch_url}
                      onClick={() => data.counterpart_watch_url && navigate(data.counterpart_watch_url)}>
                      <Icon name="globe" className="h-4 w-4" />
                      {data.is_agasobanuye ? 'Watch Original' : 'Watch Agasobanuye'}
                    </button>
                    {!data.counterpart_watch_url && <p className="watch-version-switch__hint">The other version is not available yet.</p>}
                  </div>
                )}
              </div>
            </section>

            {/* ============ SECTION 2 — DETAILS TABS + POPULAR SIDEBAR ============ */}
            <section className="watch-section watch-section--info reveal mt-14">
              <div>
                <div className="glass-panel rounded-2xl p-2 watch-tabs-card" role="tablist" aria-label="Movie details">
                  {TABS.map(([key, icon, label]) => (
                    <button key={key} type="button" className={'watch-tab' + (tab === key ? ' is-active' : '')} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                      <span><Icon name={icon} className="w-3.5 h-3.5" /></span> {label}
                      {key === 'cast' && <> <span className="watch-tab-sub">(Show All)</span></>}
                      {key === 'comments' && <> <span id="comment-count-tab" className="watch-tab-count">{comments.length}</span></>}
                    </button>
                  ))}
                </div>
                <div className="glass-panel rounded-2xl p-6 sm:p-7 mt-4 watch-tabs-content">
                  <div className="watch-scroll-body cn-scroll" ref={scrollBody}>
                    <div className={panel('description')} role="tabpanel">
                      <h2 className="text-xl font-bold text-white mb-4">Description</h2>
                      {data && (
                        <div className="watch-info-poster">
                          <img src={data.poster_url} alt={`${data.title} poster`} loading="lazy" />
                          <div><span>Now playing</span><strong>{data.title}</strong></div>
                        </div>
                      )}
                      {data && data.tagline && <p id="watch-tagline" className="text-sm text-gray-400 italic mb-4">"{data.tagline}"</p>}
                      <p id="watch-overview" className="text-sm text-gray-300 leading-relaxed">{data && data.overview}</p>
                      <div id="watch-facts" className="grid sm:grid-cols-2 gap-x-8 mt-6">
                        {data && (data.facts || []).map(([label, value]) => (
                          <div key={label} className="info-fact flex items-center justify-between text-sm"><span className="text-gray-500">{label}</span><span className="text-white font-medium text-right">{value}</span></div>
                        ))}
                      </div>
                    </div>
                    <div className={panel('cast')} role="tabpanel">
                      <h2 className="text-xl font-bold text-white mb-4">Full Cast</h2>
                      {data && (data.cast || []).length > 0 && (
                        <div id="cast-list" className="cast-grid-sm">
                          {data.cast.map((c, i) => (
                            <div key={c.name + i} className="cast-card cast-card-sm text-center">
                              <div className="cast-avatar-fallback aspect-square rounded-lg overflow-hidden mb-1 flex items-center justify-center">
                                {c.profile_url ? <img src={c.profile_url} alt={c.name} className="w-full h-full object-cover" loading="lazy" /> : <Icon name="user" className="w-4 h-4 text-white/25" />}
                              </div>
                              <p className="text-[9px] font-semibold text-white truncate">{c.name}</p><p className="text-[8px] text-gray-500 truncate">{c.character}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {data && !(data.cast || []).length && <p id="cast-empty" className="text-sm text-gray-500">Cast information isn't available for this title yet.</p>}
                    </div>
                    <div className={panel('comments')} role="tabpanel">
                      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-5">Comments <span id="comment-count" className="text-sm text-gray-400 font-normal">({comments.length})</span></h2>
                      <form id="comment-form" className="mb-6 space-y-3" onSubmit={postComment}>
                        <label htmlFor="comment-name" className="sr-only">Your name</label>
                        <input type="text" id="comment-name" placeholder="Your name (optional)" maxLength={40} value={cName} onChange={(e) => setCName(e.target.value)}
                          className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition-colors" />
                        <label htmlFor="comment-text" className="sr-only">Your comment</label>
                        <textarea id="comment-text" required maxLength={600} rows={3} placeholder="Share your thoughts on this title…" value={cText} onChange={(e) => setCText(e.target.value)}
                          className="w-full rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 transition-colors resize-none"></textarea>
                        <button type="submit" className="btn-ember px-6 py-2.5 rounded-full text-sm font-semibold">Post Comment</button>
                      </form>
                      {!comments.length && <p id="comment-empty" className="text-sm text-gray-500 py-4 text-center">Be the first to comment.</p>}
                      <div id="comment-list">
                        {comments.map((comment) => renderComment(comment))}
                      </div>
                    </div>
                    <div className={panel('owner') + ' text-center'} role="tabpanel">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-400 mb-4">Site Owner</p>
                      <div className="owner-avatar-ring mx-auto h-20 w-20 rounded-full p-[3px]">
                        <div className="h-full w-full rounded-full bg-black flex items-center justify-center overflow-hidden"><span className="text-2xl font-bold text-orange-400">EN</span></div>
                      </div>
                      <h3 className="text-lg font-bold text-white mt-4">Ndayambaje Elyse</h3>
                      <p className="text-orange-400 text-xs font-semibold mt-1">Full-Stack Developer &amp; UI/UX Designer</p>
                      <p className="text-xs text-gray-400 leading-relaxed mt-3 max-w-md mx-auto">Building fast, accessible streaming experiences with clean code and modern design — CineNova is that approach applied end to end.</p>
                      <div className="flex justify-center gap-2 mt-5" id="owner-socials">
                        {['twitter', 'github', 'linkedin'].map((n) => (
                          <a key={n} href="#" onClick={(e) => e.preventDefault()} aria-label={n.charAt(0).toUpperCase() + n.slice(1)}
                            className="bg-white/5 border border-white/10 flex h-8 w-8 items-center justify-center rounded-full text-white/70 hover:text-orange-400 hover:border-orange-500 hover:bg-orange-500/10 transition-colors"><Icon name={n} className="w-3.5 h-3.5" /></a>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5 lg:sticky lg:top-4 lg:self-start watch-side-card">
                <h2 className="text-sm font-bold uppercase tracking-wide text-white flex items-center gap-2 mb-4 flex-shrink-0"><span><Icon name="trending" className="w-4 h-4 text-orange-400" /></span> Popular Movies</h2>
                <div id="popular-movies-list" className="watch-scroll-body cn-scroll flex flex-col gap-1">
                  {popular === false && <p className="text-xs text-gray-500 px-2 py-4 text-center">Popular titles are temporarily unavailable.</p>}
                  {popular && !popular.length && <p className="text-xs text-gray-500 px-2 py-4 text-center">No popular titles right now.</p>}
                  {popular && popular.map((item, i) => <PopularItem key={item.id} item={item} rank={i + 1} />)}
                </div>
              </div>
            </section>

            {/* ============ SECTION 3 — RECOMMENDED ============ */}
            <section className="reveal mt-14">
              <h2 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
                <span className="section-icon"><Icon name={mediaType === 'tv' ? 'tv' : 'film'} className="w-4 h-4" /></span>
                <span id="recommended-heading">Recommended{data ? ' ' + data.browse_label : ''}</span>
              </h2>
              <p id="recommended-sub" className="text-sm text-gray-400 mt-2 mb-6">{data
                ? data.is_agasobanuye
                  ? `More dubbed ${mediaType === 'tv' ? 'series' : 'movies'} from the CineNova catalog.`
                  : `Titles with similar story, genre, and familiar cast members from ${data.title}.`
                : ''}</p>
              <div id="similar-grid" className="watch-recommendations-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {data?.is_agasobanuye && dubbedRecommendationsStatus === 'loading' && <p className="col-span-full py-6 text-sm text-gray-400">Loading dubbed recommendations…</p>}
                {data?.is_agasobanuye && dubbedRecommendationsStatus === 'error' && <p className="col-span-full py-6 text-sm text-red-300" role="alert">Dubbed recommendations could not be loaded.</p>}
                {data?.is_agasobanuye && dubbedRecommendationsStatus === 'ready' && !recommendations.length && <p className="col-span-full py-6 text-sm text-gray-400">No other dubbed titles are available yet.</p>}
                {data && recommendations.map((item) => <GridCard key={item.media_type + item.id} item={item} />)}
              </div>
            </section>
          </>
        )}
      </div>
    </PageShell>
  );
}
