import { useEffect } from 'react';

/** Per-page <title> and meta description (these used to live in each HTML file's <head>). */
export default function usePageMeta(title, description) {
  useEffect(() => {
    document.title = title;
    if (description !== undefined) {
      let m = document.querySelector('meta[name="description"]');
      if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); }
      m.content = description;
    }
  }, [title, description]);
}

/** Body classes that individual pages set (e.g. "no-sidebar", "cinematic-page"). */
export function useBodyClass(cls) {
  useEffect(() => {
    const list = String(cls || '').split(/\s+/).filter(Boolean);
    document.body.classList.add(...list);
    return () => document.body.classList.remove(...list);
  }, [cls]);
}
