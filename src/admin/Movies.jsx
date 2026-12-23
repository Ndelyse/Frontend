import { useCallback, useEffect, useRef, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post } from '../lib/api';

const EMPTY = { slug: '', title: '', media_type: 'movie', source: 'tmdb', tmdb_id: '', genre: '', country: '', year: '', rating: '', description: '', poster_url: '', use_vidsrc: false, episodes_text: '', video_label: 'Full Movie' };

function MoviesInner() {
  const flash = useFlash();
  const [categories, setCategories] = useState([]);
  const [countries, setCountries] = useState([]);
  const [movies, setMovies] = useState([]);
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const posterFile = useRef(null);
  const videoFile = useRef(null);

  const load = useCallback(() => get('/api/admin/movies').then((r) => setMovies((r.data && r.data.movies) || [])).catch(() => {}), []);
  useEffect(() => {
    load();
    Promise.all([get('/api/admin/categories'), get('/api/admin/countries')]).then(([c, k]) => {
      setCategories((c.data && c.data.categories) || []); setCountries((k.data && k.data.countries) || []);
    }).catch(() => {});
  }, [load]);

  const rows = movies.filter((m) => m.title.toLowerCase().includes(q.toLowerCase()));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const openModal = (slug) => {
    setForm({ ...EMPTY, slug: slug || '' });
    if (posterFile.current) posterFile.current.value = '';
    if (videoFile.current) videoFile.current.value = '';
    setModal(true);
    if (slug) {
      get('/api/admin/movies?slug=' + encodeURIComponent(slug)).then((res) => {
        const m = res.data.movie;
        setForm({ slug, title: m.title || '', media_type: m.media_type || 'movie', source: m.source || 'tmdb', tmdb_id: m.tmdb_id || '', genre: m.genre || '',
          country: m.country || '', year: m.year || '', rating: m.rating || '', description: m.description || '', poster_url: m.poster_url || '',
          use_vidsrc: !!m.use_vidsrc, episodes_text: m.episodes_text || '', video_label: 'Full Movie' });
      }).catch(() => {});
    }
  };

  const duplicate = (slug) => post('/api/admin/movies', { action: 'duplicate', slug })
    .then((res) => { flash('success', 'Duplicated as "' + ((res.data && res.data.title) || 'copy') + '". You can now edit it.'); load(); })
    .catch((err) => flash('error', err.message || 'Could not duplicate this title.'));
  const remove = (slug) => {
    if (!window.confirm('Delete this title from the catalog?')) return;
    post('/api/admin/movies', { action: 'delete', slug }).then(() => { flash('success', 'Title removed.'); load(); }).catch((err) => flash('error', err.message));
  };

  const submit = (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('action', form.slug ? 'update' : 'create');
    if (form.slug) fd.append('slug', form.slug);
    ['title', 'media_type', 'source', 'tmdb_id', 'genre', 'country', 'year', 'rating', 'description', 'poster_url'].forEach((k) => fd.append(k, form[k]));
    if (form.use_vidsrc) fd.append('use_vidsrc', '1');
    fd.append('episodes_text', form.episodes_text);
    fd.append('video_label', form.video_label);
    if (posterFile.current && posterFile.current.files[0]) fd.append('poster_file', posterFile.current.files[0]);
    if (videoFile.current && videoFile.current.files[0]) fd.append('video_file', videoFile.current.files[0]);
    post('/api/admin/movies', fd).then(() => { setModal(false); flash('success', 'Title saved.'); load(); }).catch((err) => flash('error', err.message));
  };

  return (
    <>
      <div className="admin-panel">
        <div className="admin-panel-head">
          <span className="admin-panel-title">Catalog</span>
          <button type="button" className="admin-btn admin-btn-primary" id="add-btn" onClick={() => openModal(null)}><Icon name="plus" className="w-4 h-4" /> Add Title</button>
        </div>
        <div className="admin-toolbar" style={{ padding: '1rem 1.25rem 0' }}>
          <div className="admin-search-wrap"><span className="admin-search-icon"><Icon name="search" className="w-4 h-4" /></span><input type="text" id="search-input" className="admin-input" placeholder="Search titles…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th></th><th>Title</th><th>Type</th><th>Genre</th><th>Sources</th><th></th></tr></thead>
            <tbody id="table-body">
              {rows.length ? rows.map((m) => (
                <tr key={m.slug} data-slug={m.slug}>
                  <td><img src={m.poster_url || ''} className="admin-poster-thumb" alt="" /></td>
                  <td className="admin-cell-title">{m.title}<div className="admin-cell-sub">{m.year || ''} · {m.source}</div></td>
                  <td><span className={'admin-badge admin-badge--' + m.media_type}>{m.media_type === 'tv' ? 'Series' : 'Movie'}</span></td>
                  <td className="text-gray-400">{m.genre || '—'}</td>
                  <td className="text-gray-400">{m.episode_count} source{m.episode_count === 1 ? '' : 's'}{m.use_vidsrc ? ' + VidSrc' : ''}</td>
                  <td><div className="flex gap-2 justify-end">
                    <button className="admin-icon-btn" data-action="edit" title="Edit" onClick={() => openModal(m.slug)}><Icon name="edit" className="w-4 h-4" /></button>
                    <button className="admin-icon-btn" data-action="duplicate" title="Duplicate" aria-label="Duplicate title" onClick={() => duplicate(m.slug)}><Icon name="copy" className="w-4 h-4" /></button>
                    <button className="admin-icon-btn admin-icon-btn--danger" data-action="delete" title="Delete" onClick={() => remove(m.slug)}><Icon name="trash" className="w-4 h-4" /></button>
                  </div></td>
                </tr>
              )) : <tr><td colSpan={6} className="admin-table-empty">No titles yet — click "Add Title" to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className={'admin-modal-overlay' + (modal ? ' is-open' : '')} id="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setModal(false); }}>
        <div className="admin-modal" style={{ maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-white" id="modal-title">{form.slug ? 'Edit Title' : 'Add Title'}</h3>
            <button type="button" className="admin-icon-btn" id="modal-close" onClick={() => setModal(false)}>&times;</button>
          </div>
          <form id="movie-form" onSubmit={submit}>
            <div className="admin-form-grid">
              <div className="admin-field"><label className="admin-label">Title *</label><input type="text" name="title" className="admin-input" required value={form.title} onChange={set('title')} /></div>
              <div className="admin-field"><label className="admin-label">Media Type</label>
                <select name="media_type" className="admin-select" value={form.media_type} onChange={set('media_type')}><option value="movie">Movie</option><option value="tv">Series</option></select></div>
              <div className="admin-field"><label className="admin-label">Source</label>
                <select name="source" className="admin-select" value={form.source} onChange={set('source')}><option value="tmdb">TMDB match</option><option value="local">Local-only title</option></select></div>
              <div className="admin-field"><label className="admin-label">TMDB ID</label><input type="number" name="tmdb_id" className="admin-input" placeholder="e.g. 550" value={form.tmdb_id} onChange={set('tmdb_id')} /></div>
              <div className="admin-field"><label className="admin-label">Genre</label>
                <select name="genre" className="admin-select" value={form.genre} onChange={set('genre')}><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
              <div className="admin-field"><label className="admin-label">Country</label>
                <select name="country" className="admin-select" value={form.country} onChange={set('country')}><option value="">—</option>{countries.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
              <div className="admin-field"><label className="admin-label">Year</label><input type="text" name="year" className="admin-input" placeholder="2024" value={form.year} onChange={set('year')} /></div>
              <div className="admin-field"><label className="admin-label">Rating (0-10)</label><input type="number" step="0.1" min="0" max="10" name="rating" className="admin-input" value={form.rating} onChange={set('rating')} /></div>
            </div>
            <div className="admin-field"><label className="admin-label">Description</label><textarea name="description" className="admin-textarea" rows={3} value={form.description} onChange={set('description')}></textarea></div>
            <div className="admin-form-grid">
              <div className="admin-field"><label className="admin-label">Poster URL</label><input type="text" name="poster_url" className="admin-input" placeholder="https://…" value={form.poster_url} onChange={set('poster_url')} /></div>
              <div className="admin-field"><label className="admin-label">Or upload poster</label><input type="file" ref={posterFile} className="admin-input" accept="image/*" /></div>
            </div>
            <div className="admin-field"><label className="flex items-center gap-2.5 text-sm text-white"><input type="checkbox" name="use_vidsrc" className="admin-check" checked={form.use_vidsrc} onChange={set('use_vidsrc')} /> Use VidSrc auto-embed (requires a valid TMDB ID)</label></div>
            <div className="admin-field"><label className="admin-label">Episodes / sources — one per line: <code>Label | https://embed-url</code></label>
              <textarea name="episodes_text" className="admin-textarea" rows={4} placeholder={'Full Movie | https://example.com/embed/123\nS1E1 | https://example.com/embed/456'} value={form.episodes_text} onChange={set('episodes_text')}></textarea></div>
            <div className="admin-form-grid">
              <div className="admin-field"><label className="admin-label">Or upload a video file</label><input type="file" ref={videoFile} className="admin-input" accept="video/*" /></div>
              <div className="admin-field"><label className="admin-label">Video label</label><input type="text" className="admin-input" placeholder="Full Movie" value={form.video_label} onChange={set('video_label')} /></div>
            </div>
            <div className="flex gap-3 justify-end mt-4">
              <button type="button" className="admin-btn admin-btn-ghost" id="modal-cancel" onClick={() => setModal(false)}>Cancel</button>
              <button type="submit" className="admin-btn admin-btn-primary">Save Title</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

export default function Movies() {
  return <AdminLayout active="movies" title="Movies & Series" subtitle="Add, edit, or remove catalog titles"><MoviesInner /></AdminLayout>;
}
