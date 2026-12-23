import { useEffect } from 'react';
import Sidebar from './Sidebar';
import Footer from './Footer';
import { useBodyClass } from '../lib/usePageMeta';

/** Scroll-reveal for .reveal elements (re-scans after every render so late-loaded sections animate too). */
function useReveal() {
  useEffect(() => {
    const targets = document.querySelectorAll('.reveal:not(.is-visible)');
    if (!targets.length) return undefined;
    if (!('IntersectionObserver' in window)) { targets.forEach((el) => el.classList.add('is-visible')); return undefined; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
}

/**
 * Standard public page frame: cinematic background, skip link, sidebar, <main>, footer.
 * Mirrors the <body> structure every original HTML page had.
 */
export default function PageShell({ bodyClass = 'cinematic-page', activePage, mediaType = null, background = true, sidebar = true, ownerAction, mobileSearchAtFilters = false, hideHeaderSearch = false, mainClass, children }) {
  useBodyClass(bodyClass);
  useReveal();
  return (
    <>
      {background && (
        <div className="site-cinematic-bg" aria-hidden="true">
          <div className="site-cinematic-bg__image"></div>
          <div className="site-cinematic-bg__scrim"></div>
        </div>
      )}
      <a href="#main-content" className="skip-link">Skip to main content</a>
      {sidebar && <Sidebar activePage={activePage} mediaType={mediaType} ownerAction={ownerAction} mobileSearchAtFilters={mobileSearchAtFilters} hideHeaderSearch={hideHeaderSearch} />}
      <main id="main-content" className={mainClass}>{children}</main>
      <div id="footer-root"><Footer /></div>
    </>
  );
}
