import { useCallback, useEffect, useRef, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post, invalidateCatalogCache } from '../lib/api';

const EMPTY = {
  slug: '', title: '', type: 'movie', genre: '', year: '', poster_url: '',
  description: '', season_number: 1, source_mode: 'upload', video_url: '',
  series_episodes: [], interpreter: '', agasobanuye_type: 'movie',
  agasobanuye_parts: [{ label: 'Part A', url: '' }],
};

function embedUrl(value) {
  const source = String(value || '').trim();
  const iframeSource = /<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i.exec(source);
  return iframeSource ? iframeSource[1].trim() : source;
}

function videoFromEpisodes(episodes) {
  if (!episodes || typeof episodes !== 'object') return '';
  const first = Object.values(episodes)[0];
  return typeof first === 'string' ? first : '';
}

function MoviesInner() {
  const flash = useFlash();
  const [categories, setCategories] = useState([]);
  const [movies, setMovies] = useState([]);
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewEpisode, setPreviewEpisode] = useState(0);
  const [previewPosterUpload, setPreviewPosterUpload] = useState('');
  const [previewVideoUpload, setPreviewVideoUpload] = useState('');
  const [customInterpreter, setCustomInterpreter] = useState('');
  const posterFile = useRef(null);
  const videoFile = useRef(null);
  const episodeFiles = useRef({});
  const validationToastPending = useRef(false);

  useEffect(() => () => {
    if (previewPosterUpload) URL.revokeObjectURL(previewPosterUpload);
  }, [previewPosterUpload]);
  useEffect(() => () => {
    if (previewVideoUpload) URL.revokeObjectURL(previewVideoUpload);
  }, [previewVideoUpload]);

  const load = useCallback(() => get('/api/admin/movies')
    .then((response) => setMovies(response.data?.movies || []))
    .catch((error) => flash('error', error.message || 'Could not load catalog titles.')), [flash]);

  useEffect(() => {
    load();
    get('/api/admin/categories')
      .then((response) => setCategories(response.data?.categories || []))
      .catch((error) => flash('error', error.message || 'Could not load genres.'));
  }, [load, flash]);

  const rows = movies.filter((movie) => movie.title.toLowerCase().includes(query.toLowerCase()));
  const isAgasobanuye = form.type === 'agasobanuye';
  const isSeries = form.type === 'series' || (isAgasobanuye && form.agasobanuye_type === 'series');
  const interpreterOptions = [...new Set([
    ...movies.map((movie) => String(movie.interpreter || '').trim()),
    form.interpreter !== '__other__' ? form.interpreter : '',
  ].filter(Boolean))];
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const updateEpisode = (index, key, value) => setForm((current) => ({
    ...current,
    series_episodes: current.series_episodes.map((episode, itemIndex) => (
      itemIndex === index ? { ...episode, [key]: value } : episode
    )),
  }));
  const addEpisode = () => setForm((current) => {
    const number = Math.max(0, ...current.series_episodes.map((episode) => Number(episode.episode_number) || 0)) + 1;
    return {
      ...current,
      series_episodes: [...current.series_episodes, {
        episode_number: number, title: `Episode ${number}`, video_url: '', source_mode: 'embed',
      }],
    };
  });
  const removeEpisode = (index) => {
    delete episodeFiles.current[index];
    setForm((current) => ({
      ...current,
      series_episodes: current.series_episodes.filter((_, itemIndex) => itemIndex !== index),
    }));
  };
  const updateAgasobanuyePart = (index, key, value) => setForm((current) => ({
    ...current,
    agasobanuye_parts: current.agasobanuye_parts.map((part, partIndex) => (
      partIndex === index ? { ...part, [key]: value } : part
    )),
  }));
  const addAgasobanuyePart = () => setForm((current) => {
    const index = current.agasobanuye_parts.length;
    const label = index < 26 ? `Part ${String.fromCharCode(65 + index)}` : `Part ${index + 1}`;
    return { ...current, agasobanuye_parts: [...current.agasobanuye_parts, { label, url: '' }] };
  });
  const removeAgasobanuyePart = (index) => setForm((current) => ({
    ...current,
    agasobanuye_parts: current.agasobanuye_parts.filter((_, partIndex) => partIndex !== index),
  }));

  const openModal = (slug) => {
    episodeFiles.current = {};
    if (posterFile.current) posterFile.current.value = '';
    if (videoFile.current) videoFile.current.value = '';
    setPreviewPosterUpload('');
    setPreviewVideoUpload('');
    setCustomInterpreter('');
    setForm({ ...EMPTY, slug: slug || '' });
    setPreviewOpen(false);
    setModal(true);
    if (!slug) return;
    get('/api/admin/movies?slug=' + encodeURIComponent(slug)).then((response) => {
      const movie = response.data.movie;
      const dubbed = movie.is_agasobanuye === true;
      const episodes = Array.isArray(movie.agasobanuye_episodes) ? movie.agasobanuye_episodes : [];
      const fallbackEpisodes = Object.entries(movie.episodes || {}).map(([title, video_url], index) => ({
        episode_number: index + 1, title, video_url, source_mode: 'embed',
      }));
      const editEpisodes = (episodes.length ? episodes : fallbackEpisodes).map((rawEpisode, index) => {
        const episode = rawEpisode || {};
        const episodeNumber = Number(episode.episode_number);
        const videoUrl = String(episode.video_url || '');
        return {
          ...episode,
          episode_number: Number.isSafeInteger(episodeNumber) && episodeNumber > 0 ? episodeNumber : index + 1,
          title: String(episode.title || episode.name || `Episode ${index + 1}`),
          video_url: videoUrl,
          source_mode: videoUrl.includes('/uploads/videos/') ? 'upload' : 'embed',
        };
      });
      const sourceUrl = movie.agasobanuye_video_url || videoFromEpisodes(movie.episodes) || '';
      const movieParts = Object.entries(movie.episodes || {}).map(([label, url]) => ({ label, url }));
      setForm({
        ...EMPTY,
        slug,
        title: movie.title || '',
        type: dubbed ? 'agasobanuye' : movie.media_type === 'tv' ? 'series' : 'movie',
        agasobanuye_type: movie.media_type === 'tv' ? 'series' : 'movie',
        genre: movie.genre || '',
        year: movie.year || '',
        poster_url: movie.poster_url || '',
        description: movie.description || '',
        season_number: movie.season_number || 1,
        interpreter: movie.interpreter || '',
        source_mode: sourceUrl.includes('/uploads/videos/') ? 'upload' : 'embed',
        video_url: sourceUrl,
        series_episodes: editEpisodes,
        agasobanuye_parts: movieParts.length ? movieParts : [{ label: 'Full Movie', url: sourceUrl }],
      });
    }).catch((error) => flash('error', error.message || 'Could not load this title.'));
  };

  const duplicate = (slug) => post('/api/admin/movies', { action: 'duplicate', slug })
    .then((response) => {
      flash('success', `Duplicated as "${response.data?.title || 'copy'}".`);
      invalidateCatalogCache();
      load();
    })
    .catch((error) => flash('error', error.message || 'Could not duplicate this title.'));

  const remove = () => {
    if (!deleteTarget) return;
    setDeleting(true);
    post('/api/admin/movies', { action: 'delete', slug: deleteTarget.slug })
      .then(() => {
        setMovies((current) => current.filter((movie) => movie.slug !== deleteTarget.slug));
        invalidateCatalogCache();
        setDeleteTarget(null);
        flash('success', 'Deleted successfully.');
      })
      .catch((error) => flash('error', error.message || 'Could not delete this title.'))
      .finally(() => setDeleting(false));
  };

  const submit = (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const mediaType = isSeries ? 'tv' : 'movie';
    const data = new FormData();
    data.append('action', form.slug ? 'update' : 'create');
    if (form.slug) data.append('slug', form.slug);
    data.append('title', form.title.trim());
    data.append('media_type', mediaType);
    data.append('source', 'local');
    data.append('genre', form.genre);
    data.append('year', form.year);
    data.append('description', form.description);
    data.append('poster_url', form.poster_url);
    data.append('season_number', isSeries ? String(form.season_number || 1) : '1');
    data.append('is_agasobanuye', isAgasobanuye ? '1' : '0');
    data.append('interpreter', isAgasobanuye
      ? (form.interpreter === '__other__' ? customInterpreter.trim() : form.interpreter)
      : '');
    if (posterFile.current?.files?.[0]) data.append('poster_file', posterFile.current.files[0]);

    if (isSeries) {
      data.append('series_episodes', JSON.stringify(form.series_episodes.map(({ episode_number, title, video_url }) => ({
        episode_number, title, video_url: embedUrl(video_url),
      }))));
      form.series_episodes.forEach((episode, index) => {
        const file = episodeFiles.current[index]?.files?.[0];
        if (file) data.append(`episode_file_${index}`, file);
      });
    } else if (isAgasobanuye && form.source_mode === 'embed') {
      const parts = form.agasobanuye_parts
        .map((part) => ({ label: String(part.label || '').trim(), url: embedUrl(part.url) }))
        .filter((part) => part.label && part.url);
      data.append('episodes_text', parts.map((part) => `${part.label} | ${part.url}`).join('\n'));
      data.append('video_label', parts[0]?.label || 'Full Movie');
    } else {
      data.append('episodes_text', form.source_mode === 'embed' && form.video_url
        ? `Full Movie | ${embedUrl(form.video_url)}`
        : form.video_url ? `Full Movie | ${form.video_url}` : '');
      data.append('video_label', 'Full Movie');
      if (form.source_mode === 'upload' && videoFile.current?.files?.[0]) {
        data.append('video_file', videoFile.current.files[0]);
      }
    }

    post('/api/admin/movies', data)
      .then((response) => {
        const savedMovie = response.data?.movie;
        if (savedMovie) {
          setMovies((current) => form.slug
            ? current.map((movie) => movie.slug === form.slug ? savedMovie : movie)
            : [savedMovie, ...current]);
        }
        load();
        invalidateCatalogCache();
        setModal(false);
        const label = form.type === 'movie' ? 'Movie' : form.type === 'series' ? 'Series' : 'Agasobanuye';
        flash('success', `${label} saved successfully.`);
      })
      .catch((error) => flash('error', error.message || 'Could not save this title.'))
      .finally(() => setSaving(false));
  };

  const previewVideo = isSeries
    ? form.series_episodes[previewEpisode]?.video_url
    : isAgasobanuye && form.source_mode === 'embed'
      ? form.agasobanuye_parts[previewEpisode]?.url || form.video_url
      : form.video_url;
  const previewSource = previewVideoUpload || embedUrl(previewVideo);
  const previewDirect = /(?:\.mp4|\.webm|\.m4v|\.mov|\.m3u8)(?:[?#].*)?$/i.test(previewSource)
    || /\/uploads\/videos\//i.test(previewSource);

  return (
    <>
      <div className="admin-panel">
        <div className="admin-panel-head">
          <span className="admin-panel-title">Catalog</span>
          <button type="button" className="admin-btn admin-btn-primary" onClick={() => openModal(null)}>
            <Icon name="plus" className="w-4 h-4" /> Add Title
          </button>
        </div>
        <div className="admin-toolbar" style={{ padding: '1rem 1.25rem 0' }}>
          <div className="admin-search-wrap">
            <span className="admin-search-icon"><Icon name="search" className="w-4 h-4" /></span>
            <input type="text" className="admin-input" placeholder="Search titles…" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th></th><th>Title</th><th>Type</th><th>Genre</th><th>Sources</th><th></th></tr></thead>
            <tbody>
              {rows.length ? rows.map((movie) => (
                <tr key={movie.slug}>
                  <td><img src={movie.poster_url || ''} className="admin-poster-thumb" alt="" /></td>
                  <td className="admin-cell-title">{movie.title}<div className="admin-cell-sub">{movie.year || ''}</div></td>
                  <td><span className={'admin-badge admin-badge--' + movie.media_type}>{movie.media_type === 'tv' ? (movie.is_agasobanuye ? 'Agasobanuye' : 'Series') : 'Movie'}</span></td>
                  <td className="text-gray-400">{movie.genre || '—'}</td>
                  <td className="text-gray-400">{movie.episode_count} source{movie.episode_count === 1 ? '' : 's'}</td>
                  <td><div className="flex gap-2 justify-end">
                    <button type="button" className="admin-icon-btn" title="Edit" aria-label="Edit title" onClick={() => openModal(movie.slug)}><Icon name="edit" className="w-4 h-4" /></button>
                    <button type="button" className="admin-icon-btn" title="Duplicate" aria-label="Duplicate title" onClick={() => duplicate(movie.slug)}><Icon name="copy" className="w-4 h-4" /></button>
                    <button type="button" className="admin-icon-btn admin-icon-btn--danger" title="Delete" aria-label={`Delete ${movie.title}`} onClick={() => setDeleteTarget(movie)}><Icon name="trash" className="w-4 h-4" /></button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={6} className="admin-table-empty">No titles yet — click "Add Title" to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className={'admin-modal-overlay admin-glass-overlay' + (modal ? ' is-open' : '')} onClick={(event) => { if (event.target === event.currentTarget) setModal(false); }}>
        <div className="admin-modal admin-glass-modal admin-title-modal" role="dialog" aria-modal="true" aria-labelledby="title-modal-heading">
          <div className="admin-glass-heading">
            <div><p className="admin-glass-kicker">CINENOVA CATALOG</p><h2 id="title-modal-heading">{form.slug ? 'Edit title' : 'Add a title'}</h2></div>
            <button type="button" className="admin-icon-btn" aria-label="Close" onClick={() => setModal(false)}>&times;</button>
          </div>
          <form onSubmit={submit} onInvalid={(event) => {
            event.preventDefault();
            if (validationToastPending.current) return;
            validationToastPending.current = true;
            flash('error', `Validation error: ${event.target.validationMessage || 'Please check the required fields.'}`);
            window.setTimeout(() => { validationToastPending.current = false; }, 0);
          }}>
            <div className="admin-form-grid admin-modal-grid">
              <div className="admin-field"><label className="admin-label" htmlFor="title-name">Title *</label><input id="title-name" className="admin-input" required value={form.title} onChange={set('title')} /></div>
              <div className="admin-field"><label className="admin-label" htmlFor="title-type">Type *</label>
                <select id="title-type" className="admin-select" value={form.type} onChange={(event) => {
                  const type = event.target.value;
                  setForm((current) => ({
                    ...current,
                    type,
                    agasobanuye_parts: current.agasobanuye_parts.length ? current.agasobanuye_parts : EMPTY.agasobanuye_parts,
                  }));
                }}>
                  <option value="movie">Movie</option><option value="series">Series</option><option value="agasobanuye">Agasobanuye</option>
                </select>
                {isAgasobanuye && <div className="mt-3">
                  <label className="admin-label" htmlFor="agasobanuye-media-type">Agasobanuye format</label>
                  <select id="agasobanuye-media-type" className="admin-select" value={form.agasobanuye_type} onChange={set('agasobanuye_type')}>
                    <option value="movie">Movie</option><option value="series">Series</option>
                  </select>
                </div>}
              </div>
              <div className="admin-field"><label className="admin-label" htmlFor="title-genre">Category / Genre</label>
                <select id="title-genre" className="admin-select" value={form.genre} onChange={set('genre')}>
                  <option value="">Select a genre</option>{categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
                </select>
              </div>
              <div className="admin-field"><label className="admin-label" htmlFor="title-year">Release Year</label><input id="title-year" type="number" min="1888" max="2200" className="admin-input" placeholder="2026" value={form.year} onChange={set('year')} /></div>
            </div>

            {form.type === 'agasobanuye' && (
              <div className="admin-form-grid admin-modal-grid">
                <div className="admin-field">
                  <label className="admin-label" htmlFor="title-interpreter">Umusobanuzi (Translator)</label>
                  <select id="title-interpreter" className="admin-select" value={form.interpreter} onChange={set('interpreter')}>
                    <option value="">Select a translator</option>
                    {interpreterOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                    <option value="__other__">Add a new translator…</option>
                  </select>
                </div>
                {form.interpreter === '__other__' && (
                  <div className="admin-field">
                    <label className="admin-label" htmlFor="title-new-interpreter">New translator name</label>
                    <input id="title-new-interpreter" className="admin-input" value={customInterpreter}
                      onChange={(event) => setCustomInterpreter(event.target.value)} />
                  </div>
                )}
              </div>
            )}

            <div className="admin-form-grid admin-modal-grid">
              <div className="admin-field"><label className="admin-label" htmlFor="title-poster">Poster Image URL</label><input id="title-poster" type="url" className="admin-input" placeholder="https://…" value={form.poster_url} onChange={set('poster_url')} /></div>
              <div className="admin-field"><label className="admin-label" htmlFor="poster-upload">Or upload poster</label><input id="poster-upload" type="file" ref={posterFile} className="admin-input" accept="image/*" onChange={(event) => setPreviewPosterUpload(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} /></div>
            </div>

            {isSeries ? (
              <section className="admin-series-editor">
                <div className="admin-form-grid admin-modal-grid">
                  <div className="admin-field"><label className="admin-label" htmlFor="season-number">Season Number</label><input id="season-number" type="number" min="1" className="admin-input" value={form.season_number} onChange={set('season_number')} /></div>
                  <div className="admin-series-summary"><span>{form.series_episodes.length}</span> episode{form.series_episodes.length === 1 ? '' : 's'} added</div>
                </div>
                <div className="admin-episode-heading"><h3>Episodes Manager</h3><button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={addEpisode}>+ Add Episode</button></div>
                {form.series_episodes.map((episode, index) => (
                  <div className="admin-episode-row" key={`episode-${index}`}>
                    <div className="admin-episode-fields">
                      <div className="admin-field"><label className="admin-label">Episode Number</label><input type="number" min="1" className="admin-input" value={episode.episode_number} onChange={(event) => updateEpisode(index, 'episode_number', event.target.value)} /></div>
                      <div className="admin-field"><label className="admin-label">Episode Title</label><input type="text" className="admin-input" required value={episode.title} onChange={(event) => updateEpisode(index, 'title', event.target.value)} /></div>
                      <div className="admin-field admin-episode-source">
                        <div className="admin-source-toggle" role="group" aria-label={`Source for episode ${index + 1}`}>
                          <button type="button" className={episode.source_mode === 'upload' ? 'is-active' : ''} onClick={() => updateEpisode(index, 'source_mode', 'upload')}>Upload File</button>
                          <button type="button" className={episode.source_mode === 'embed' ? 'is-active' : ''} onClick={() => updateEpisode(index, 'source_mode', 'embed')}>Embed URL</button>
                        </div>
                        {episode.source_mode === 'upload'
                          ? <input type="file" ref={(element) => { episodeFiles.current[index] = element; }} className="admin-input" accept="video/*" aria-label={`Upload episode ${index + 1}`} onChange={(event) => {
                            if (event.target.files?.[0]) {
                              setPreviewEpisode(index);
                              setPreviewVideoUpload(URL.createObjectURL(event.target.files[0]));
                            } else setPreviewVideoUpload('');
                          }} />
                          : <input type="text" className="admin-input" placeholder="Embed URL or iframe code" value={episode.video_url || ''} onChange={(event) => updateEpisode(index, 'video_url', event.target.value)} />}
                      </div>
                    </div>
                    <button type="button" className="admin-btn admin-btn-danger admin-btn-sm admin-episode-remove" onClick={() => removeEpisode(index)}>Remove</button>
                  </div>
                ))}
              </section>
            ) : isAgasobanuye ? (
              <section className="admin-movie-source">
                <label className="admin-label">Agasobanuye movie sources</label>
                <div className="admin-source-toggle admin-source-toggle--main" role="group" aria-label="Agasobanuye movie source type">
                  <button type="button" className={form.source_mode === 'upload' ? 'is-active' : ''} onClick={() => setForm((current) => ({ ...current, source_mode: 'upload' }))}>Upload Movie</button>
                  <button type="button" className={form.source_mode === 'embed' ? 'is-active' : ''} onClick={() => setForm((current) => ({ ...current, source_mode: 'embed' }))}>Embed Links</button>
                </div>
                {form.source_mode === 'upload' ? (
                  <>
                    <input type="file" ref={videoFile} className="admin-input" accept="video/*" aria-label="Upload Agasobanuye movie video"
                      onChange={(event) => setPreviewVideoUpload(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} />
                    <input type="text" className="admin-input mt-2" aria-label="Existing Agasobanuye movie URL" placeholder="Existing video URL, if any"
                      value={form.video_url} onChange={set('video_url')} />
                  </>
                ) : (
                  <>
                    {form.agasobanuye_parts.map((part, index) => (
                      <div className="admin-episode-row admin-agas-embed-row" key={`agas-part-${index}`}>
                        <div className="admin-episode-fields">
                          <div className="admin-field"><label className="admin-label" htmlFor={`agas-part-label-${index}`}>Part Label</label>
                            <input id={`agas-part-label-${index}`} type="text" className="admin-input" maxLength={120} required placeholder={`Part ${String.fromCharCode(65 + (index % 26))}`}
                              value={part.label} onChange={(event) => updateAgasobanuyePart(index, 'label', event.target.value)} />
                          </div>
                          <div className="admin-field"><label className="admin-label" htmlFor={`agas-part-url-${index}`}>Embed URL</label>
                            <input id={`agas-part-url-${index}`} type="text" className="admin-input" required placeholder="https://… or iframe code"
                              value={part.url} onChange={(event) => updateAgasobanuyePart(index, 'url', event.target.value)} />
                          </div>
                        </div>
                        <button type="button" className="admin-btn admin-btn-danger admin-btn-sm admin-episode-remove" disabled={form.agasobanuye_parts.length <= 1}
                          onClick={() => removeAgasobanuyePart(index)}>Remove</button>
                      </div>
                    ))}
                    <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm mt-3" onClick={addAgasobanuyePart}>
                      <Icon name="plus" className="w-4 h-4" /> Add Another Embed
                    </button>
                  </>
                )}
              </section>
            ) : (
              <section className="admin-movie-source">
                <label className="admin-label">Video source</label>
                <div className="admin-source-toggle admin-source-toggle--main" role="group" aria-label="Movie video source">
                  <button type="button" className={form.source_mode === 'upload' ? 'is-active' : ''} onClick={() => setForm((current) => ({ ...current, source_mode: 'upload' }))}>Upload Movie</button>
                  <button type="button" className={form.source_mode === 'embed' ? 'is-active' : ''} onClick={() => setForm((current) => ({ ...current, source_mode: 'embed' }))}>Use Embed</button>
                </div>
                {form.source_mode === 'upload'
                  ? <input type="file" ref={videoFile} className="admin-input" accept="video/*" aria-label="Upload movie video" onChange={(event) => setPreviewVideoUpload(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} />
                  : <input type="text" className="admin-input" placeholder="Embed URL or iframe code" value={form.video_url} onChange={set('video_url')} />}
              </section>
            )}

            <div className="admin-field admin-description-field"><label className="admin-label" htmlFor="title-description">Description</label><textarea id="title-description" className="admin-textarea" rows={3} value={form.description} onChange={set('description')} /></div>
            <div className="admin-modal-actions">
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setPreviewOpen(true)}>Preview</button>
              <div className="flex gap-2">
                <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setModal(false)}>Cancel</button>
                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className={'admin-modal-overlay admin-glass-overlay admin-preview-overlay' + (previewOpen ? ' is-open' : '')} onClick={(event) => { if (event.target === event.currentTarget) setPreviewOpen(false); }}>
        <div className="admin-modal admin-glass-modal admin-live-preview" role="dialog" aria-modal="true" aria-labelledby="preview-heading">
          <div className="admin-glass-heading"><div><p className="admin-glass-kicker">LIVE PREVIEW</p><h2 id="preview-heading">{form.title || 'Untitled'}</h2></div><button type="button" className="admin-icon-btn" aria-label="Close preview" onClick={() => setPreviewOpen(false)}>&times;</button></div>
          <div className="admin-preview-card">
            {(previewPosterUpload || form.poster_url) && <img src={previewPosterUpload || form.poster_url} alt="" />}
            <div><span className="admin-preview-type">{isAgasobanuye ? `Agasobanuye ${isSeries ? 'Series' : 'Movie'}` : form.type === 'series' ? 'Series' : 'Movie'}</span><h3>{form.title || 'Your title'}</h3>
              <p>{[form.year, form.genre].filter(Boolean).join(' · ') || 'Release year · Genre'}</p><p className="admin-preview-description">{form.description || 'Your description will appear here.'}</p>
            </div>
          </div>
          {isSeries && form.series_episodes.length > 0 && (
            <div className="admin-preview-episodes"><h3>Season {form.season_number || 1}</h3><div>
              {form.series_episodes.map((episode, index) => <button type="button" key={`preview-${index}`} className={previewEpisode === index ? 'is-active' : ''} onClick={() => {
                setPreviewEpisode(index);
                const file = episodeFiles.current[index]?.files?.[0];
                setPreviewVideoUpload(file ? URL.createObjectURL(file) : '');
              }}>Episode {episode.episode_number || index + 1}: {episode.title || 'Untitled'}</button>)}
            </div></div>
          )}
          {isAgasobanuye && !isSeries && form.source_mode === 'embed' && form.agasobanuye_parts.length > 0 && (
            <div className="admin-preview-episodes"><h3>Movie Parts</h3><div>
              {form.agasobanuye_parts.map((part, index) => <button type="button" key={`preview-part-${index}`} className={previewEpisode === index ? 'is-active' : ''} onClick={() => setPreviewEpisode(index)}>{part.label || `Part ${index + 1}`}</button>)}
            </div></div>
          )}
          <div className="admin-preview-player">
            {previewSource
              ? previewDirect
                ? <video key={previewSource} src={previewSource} controls />
                : <iframe key={previewSource} src={previewSource} title="Live video preview" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
              : <div className="admin-preview-empty">Add a video source to preview the player.</div>}
          </div>
        </div>
      </div>

      <div className={'admin-modal-overlay admin-glass-overlay' + (deleteTarget ? ' is-open' : '')} onClick={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteTarget(null); }}>
        <div className="admin-modal admin-glass-modal admin-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-heading">
          <div className="admin-delete-mark"><Icon name="trash" className="w-5 h-5" /></div>
          <h2 id="delete-heading">Delete this title?</h2><p><strong>{deleteTarget?.title}</strong> will be removed from the catalog. This cannot be undone.</p>
          <div className="admin-modal-actions"><button type="button" className="admin-btn admin-btn-ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="admin-btn admin-btn-danger" disabled={deleting} onClick={remove}>{deleting ? 'Deleting…' : 'Delete title'}</button></div>
        </div>
      </div>
    </>
  );
}

export default function Movies() {
  return <AdminLayout active="movies" title="Movies & Series" subtitle="Add, edit, or remove catalog titles"><MoviesInner /></AdminLayout>;
}
