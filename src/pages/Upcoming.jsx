import { useEffect, useState } from 'react';
import PageShell from '../components/PageShell';
import { GridCard } from '../components/Cards';
import { get } from '../lib/api';
import { useSearchParams } from '../lib/router';
import usePageMeta from '../lib/usePageMeta';

const PAGE_SIZE = 24;

export default function Upcoming() {
  const mediaType = useSearchParams().get('media') === 'tv' ? 'tv' : 'movie';
  const title = mediaType === 'tv' ? 'Upcoming Series' : 'Upcoming Movies';
  usePageMeta(`${title} — CineNova`, `Explore ${title.toLowerCase()} coming soon to CineNova.`);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setItems([]);
    setPage(0);
    setTotalPages(1);
    get(`/api/catalog?type=upcoming&media=${mediaType}&page=1&limit=${PAGE_SIZE}`)
      .then((response) => {
        if (!active) return;
        setItems(response.data?.items || []);
        setPage(Number(response.data?.page) || 1);
        setTotalPages(Number(response.data?.total_pages) || 1);
        setStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        console.error('Upcoming movies failed to load:', error);
        setStatus('error');
      });
    return () => { active = false; };
  }, [mediaType]);

  const loadMore = async () => {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await get(`/api/catalog?type=upcoming&media=${mediaType}&page=${nextPage}&limit=${PAGE_SIZE}`);
      const nextItems = response.data?.items || [];
      setItems((current) => {
        const seen = new Set(current.map((item) => `${item.media_type}:${item.id}`));
        return current.concat(nextItems.filter((item) => {
          const key = `${item.media_type}:${item.id}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }));
      });
      setPage(Number(response.data?.page) || nextPage);
      setTotalPages(Number(response.data?.total_pages) || totalPages);
      setLoadMoreError('');
    } catch (error) {
      console.error('More upcoming movies failed to load:', error);
      setLoadMoreError('More upcoming movies could not be loaded. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <PageShell activePage="upcoming" mediaType="movie" hideHeaderSearch>
      <section className="container mx-auto px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-400">Coming soon</p>
        <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-gray-300">A look at the stories arriving soon.</p>

        {status === 'loading' && <p className="py-16 text-center text-gray-400" role="status">Loading upcoming movies…</p>}
        {status === 'error' && <p className="py-16 text-center text-red-300" role="alert">Upcoming movies could not be loaded. Please try again later.</p>}
        {status === 'ready' && !items.length && <p className="py-16 text-center text-gray-400">No upcoming {mediaType === 'tv' ? 'series' : 'movies'} are available right now.</p>}
        {status === 'ready' && !!items.length && (
          <>
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {items.map((item) => <GridCard key={`${item.media_type}:${item.id}`} item={item} actionLabel="Coming Soon" />)}
            </div>
            {page < totalPages && (
              <div className="mt-10 text-center">
                <button type="button" className="btn-ghost rounded-full px-6 py-3 text-sm font-semibold text-white"
                  disabled={loadingMore} onClick={loadMore}>
                  {loadingMore ? 'Loading…' : 'Load More'}
                </button>
                {loadMoreError && <p className="mt-3 text-sm text-red-300" role="alert">{loadMoreError}</p>}
              </div>
            )}
          </>
        )}
      </section>
    </PageShell>
  );
}
