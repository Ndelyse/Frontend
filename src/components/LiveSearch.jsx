import { useEffect, useState } from 'react';
import Icon from '../lib/Icon';
import { get } from '../lib/api';
import { SearchListItem } from './Cards';

export default function LiveSearch({ className = '' }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const isDesktopSearch = className.includes('desktop-header-search');

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setStatus('idle');
      return undefined;
    }

    let active = true;
    setStatus('loading');
    const timer = window.setTimeout(() => {
      get(`/api/catalog?type=search&q=${encodeURIComponent(term)}`)
        .then((response) => {
          if (!active) return;
          setResults(response.data?.items || []);
          setStatus('ready');
        })
        .catch((error) => {
          if (!active) return;
          console.error('Live movie search failed:', error);
          setResults([]);
          setStatus('error');
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className={`header-search-wrap ${className}`.trim()}>
      <Icon name="search" className="header-search-icon" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search movies & series..."
        aria-label="Search movies and series"
        aria-controls={isDesktopSearch ? 'header-live-search' : undefined}
        aria-expanded={query.trim().length >= 2}
        autoComplete="off"
      />
      {query && (
        <button type="button" className="header-search-clear" onClick={() => setQuery('')} aria-label="Clear search">
          <Icon name="close" className="h-4 w-4" />
        </button>
      )}
      {query.trim().length >= 2 && (
        <div id={isDesktopSearch ? 'header-live-search' : undefined} className="header-live-search" role="region" aria-label="Live search results">
          <div className="header-live-search-results" aria-live="polite">
            {status === 'loading' && <p className="header-search-message">Searching movies…</p>}
            {status === 'error' && <p className="header-search-message header-search-message--error">Movie search is unavailable. Please try again.</p>}
            {status === 'ready' && !results.length && <p className="header-search-message">No movies found.</p>}
            {status === 'ready' && results.map((item) => (
              <div key={`${item.media_type}-${item.id}`}>
                <SearchListItem item={item} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
