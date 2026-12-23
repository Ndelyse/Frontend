import { useEffect, useState } from 'react';
import { AgasobanuyeCard } from '../components/Cards';
import PageShell from '../components/PageShell';
import { get } from '../lib/api';
import usePageMeta from '../lib/usePageMeta';

export default function Agasobanuye() {
  usePageMeta('Agasobanuye — CineNova', 'Browse Kinyarwanda-dubbed movies and series on CineNova.');
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
    get('/api/catalog?type=agasobanuye')
      .then((response) => {
        if (!active) return;
        setRows((response.data?.rows || []).filter((row) => row.items?.length));
        setStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        console.error('Agasobanuye catalog failed to load:', error);
        setStatus('error');
      });
    return () => { active = false; };
  }, []);

  return (
    <PageShell activePage="agasobanuye" mediaType="movie">
      <section className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-orange-400">Kinyarwanda audio</p>
          <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Agasobanuye</h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-300">Movies and series with Kinyarwanda narration.</p>
        </header>
        {status === 'loading' && <p className="py-12 text-center text-gray-400" role="status">Loading Agasobanuye titles…</p>}
        {status === 'error' && <p className="py-12 text-center text-red-300" role="alert">Could not load Agasobanuye titles. Please try again later.</p>}
        {status === 'ready' && !rows.length && <p className="py-12 text-center text-gray-400">No Agasobanuye titles are available right now.</p>}
        {status === 'ready' && rows.map((row) => (
          <section key={row.genre} className="mb-10">
            <h2 className="mb-4 text-xl font-bold text-white sm:text-2xl">{row.genre}</h2>
            <div className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar">
              {row.items.map((movie) => <AgasobanuyeCard key={`${movie.media_type}-${movie.id}`} movie={movie} />)}
            </div>
          </section>
        ))}
      </section>
    </PageShell>
  );
}
