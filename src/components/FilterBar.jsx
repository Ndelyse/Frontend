import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { get } from '../lib/api';
import LiveSearch from './LiveSearch';

const ITEM = 'text-left w-full px-3 py-2 rounded-lg text-xs font-medium text-gray-300 hover:bg-white/5 hover:text-white transition-colors';
const SEARCH = 'w-full px-3 py-2 mb-3 bg-black/50 rounded-lg text-xs text-white placeholder-gray-500 border border-white/10 focus:border-orange-500 outline-none transition-colors';

/** Centered Categories / Countries filter pills with searchable dropdowns. */
export default function FilterBar({ mediaType, onGenreChange, onCountryChange }) {
  const [genres, setGenres] = useState([]);
  const [countries, setCountries] = useState([]);
  const [open, setOpen] = useState(null); // 'cat' | 'country' | null
  const [genre, setGenre] = useState({ id: '', name: '' });
  const [country, setCountry] = useState({ code: '', name: '' });
  const [catQ, setCatQ] = useState('');
  const [countryQ, setCountryQ] = useState('');

  useEffect(() => {
    get(`/api/catalog?type=genres&media=${mediaType}`).then((r) => setGenres((r.data && r.data.genres) || [])).catch(() => {});
    get('/api/catalog?type=countries').then((r) => setCountries((r.data && r.data.countries) || [])).catch(() => {});
  }, [mediaType]);
  useEffect(() => {
    const close = () => setOpen(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const scrollToGrid = () => { const g = document.getElementById('grid-section'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const pickGenre = (id, name) => { setGenre({ id, name }); setOpen(null); onGenreChange(id); scrollToGrid(); };
  const pickCountry = (code, name) => { setCountry({ code, name }); setOpen(null); onCountryChange(code); scrollToGrid(); };
  const stop = (e) => e.stopPropagation();
  const toggle = (which) => (e) => { e.stopPropagation(); setOpen((o) => (o === which ? null : which)); };

  return (
    <div className="filter-bar-wrap w-full flex flex-col items-center gap-3 px-4 py-6 relative z-30" id="filter-bar-wrap">
      <div className="relative">
        <div className="glass-panel rounded-full flex items-center gap-1 p-1.5 shadow-xl">
          <button id="cat-toggle" type="button" className="filter-pill" onClick={toggle('cat')}>
            <Icon name="grid" className="w-4 h-4" /><span>{genre.id ? genre.name : 'Categories'}</span><Icon name="chevron-down" className="w-3.5 h-3.5 opacity-50" />
          </button>
          <div className="w-px h-5 bg-white/10" aria-hidden="true"></div>
          <button id="country-toggle" type="button" className="filter-pill" onClick={toggle('country')}>
            <Icon name="globe" className="w-4 h-4" /><span>{country.code ? country.name : 'Countries'}</span><Icon name="chevron-down" className="w-3.5 h-3.5 opacity-50" />
          </button>
        </div>
        <div id="cat-panel" onClick={stop} className={'filter-dropdown glass-panel rounded-2xl p-4 shadow-2xl w-[min(88vw,260px)] max-h-[70vh]' + (open === 'cat' ? ' is-open' : '')}>
          <label htmlFor="cat-search" className="sr-only">Search categories</label>
          <input type="text" id="cat-search" placeholder="Search categories…" className={SEARCH} value={catQ} onChange={(e) => setCatQ(e.target.value)} />
          <div className="flex flex-col gap-1 max-h-[55vh] overflow-y-auto pr-1 hide-scrollbar" id="cat-list">
            <button className={'cat-item ' + (!genre.id ? 'is-active ' : '') + ITEM} onClick={() => pickGenre('', '')}>All Genres</button>
            {genres.filter((g) => g.name.toLowerCase().includes(catQ.toLowerCase())).map((g) => (
              <button key={g.id} className={'cat-item ' + (String(genre.id) === String(g.id) ? 'is-active ' : '') + ITEM} onClick={() => pickGenre(String(g.id), g.name)}>{g.name}</button>
            ))}
          </div>
        </div>
        <div id="country-panel" onClick={stop} className={'filter-dropdown glass-panel rounded-2xl p-4 shadow-2xl w-[min(88vw,260px)] max-h-[70vh]' + (open === 'country' ? ' is-open' : '')}>
          <label htmlFor="country-search" className="sr-only">Search countries</label>
          <input type="text" id="country-search" placeholder="Search countries…" className={SEARCH} value={countryQ} onChange={(e) => setCountryQ(e.target.value)} />
          <div className="flex flex-col gap-1 max-h-[55vh] overflow-y-auto pr-1 hide-scrollbar" id="country-list">
            <button className={'country-item ' + (!country.code ? 'is-active ' : '') + ITEM} onClick={() => pickCountry('', '')}>All Countries</button>
            {countries.filter((c) => c.name.toLowerCase().includes(countryQ.toLowerCase())).map((c) => (
              <button key={c.code} className={'country-item ' + (country.code === c.code ? 'is-active ' : '') + ITEM} onClick={() => pickCountry(c.code, c.name)}>{c.name}</button>
            ))}
          </div>
        </div>
        <LiveSearch className="filter-live-search" />
      </div>
    </div>
  );
}
