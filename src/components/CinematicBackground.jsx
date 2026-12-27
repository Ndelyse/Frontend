import { useEffect, useState } from 'react';
import { get } from '../lib/api';

export default function CinematicBackground() {
  const [frames, setFrames] = useState(['', '']);
  const [activeFrame, setActiveFrame] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;

    get('/api/catalog?type=trending&media=movie&window=week&limit=12')
      .then((response) => {
        const images = [...new Set((response.data?.items || [])
          .map((item) => item.backdrop_url || item.poster_url)
          .filter(Boolean))];
        if (!images.length) {
          console.warn('No movie images are available for the cinematic background.');
          return;
        }

        setFrames([images[0], '']);
        if (images.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        let currentFrame = 0;
        let imageIndex = 1;
        let loading = false;
        let failedImages = 0;
        let nextImageUrl = '';
        const preloadNext = () => {
          if (loading || cancelled) return;
          loading = true;
          const image = new window.Image();
          image.onload = () => {
            loading = false;
            if (cancelled) return;
            failedImages = 0;
            nextImageUrl = images[imageIndex];
          };
          image.onerror = () => {
            loading = false;
            if (cancelled) return;
            failedImages += 1;
            imageIndex = (imageIndex + 1) % images.length;
            if (failedImages < images.length - 1) preloadNext();
            else console.warn('Movie images could not be loaded for the cinematic background.');
          };
          image.src = images[imageIndex];
        };
        const rotate = () => {
          if (!nextImageUrl) return;
          const nextFrame = 1 - currentFrame;
          const nextImage = nextImageUrl;
          nextImageUrl = '';
          setFrames((current) => {
            const next = [...current];
            next[nextFrame] = nextImage;
            return next;
          });
          setActiveFrame(nextFrame);
          currentFrame = nextFrame;
          imageIndex = (imageIndex + 1) % images.length;
          preloadNext();
        };
        preloadNext();
        timer = window.setInterval(rotate, 2000);
      })
      .catch((error) => {
        if (!cancelled) console.warn('Unable to load the movie cinematic background; using the site image instead.', error);
      });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="cinematic-background" aria-hidden="true">
      {frames.map((url, index) => url && (
        <img key={index} src={url} alt="" className={index === activeFrame ? 'auth-background-slide is-active' : 'auth-background-slide'} />
      ))}
    </div>
  );
}
