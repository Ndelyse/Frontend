import { useEffect, useRef, useState } from 'react';

const FADE_DURATION = 1400;

export default function HeroBackground({ imageUrl, children }) {
  const [layers, setLayers] = useState([]);
  const currentKey = useRef(0);

  useEffect(() => {
    if (!imageUrl) {
      setLayers([]);
      return undefined;
    }
    const key = ++currentKey.current;
    setLayers((previous) => {
      if (previous[0]?.url === imageUrl) return previous;
      return [
        { key, url: imageUrl, current: true },
        ...previous.slice(0, 1).map((layer) => ({ ...layer, current: false })),
      ];
    });
    const timer = window.setTimeout(() => {
      setLayers((previous) => previous.filter((layer) => layer.key === key));
    }, FADE_DURATION);
    return () => window.clearTimeout(timer);
  }, [imageUrl]);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden hero-background" aria-hidden="true">
      {layers.map((layer) => (
        <div
          key={layer.key}
          className={'absolute inset-0 bg-cover bg-center hero-background-image' + (layer.current ? ' hero-background-image--current' : '')}
          style={{ backgroundImage: `url("${layer.url}")` }}
        />
      ))}
      {children}
    </div>
  );
}
