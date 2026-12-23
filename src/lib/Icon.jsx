import { FILLED, PATHS } from './iconPaths';

/** Inline SVG icon — same registry and rendering rules as the original cnIcon(). */
export default function Icon({ name, className = 'w-5 h-5' }) {
  const filled = FILLED.has(name);
  return (
    <svg className={className} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'}
      aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[name] || '' }} />
  );
}
