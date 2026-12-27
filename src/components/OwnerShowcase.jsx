import { useEffect, useRef, useState } from 'react';
import Icon from '../lib/Icon';
import { get, subscribeToOwnerProfileUpdates } from '../lib/api';
import { DEFAULT_OWNER_PROFILE } from '../lib/ownerProfile';

function whatsappUrl(number) {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits) return '';
  const international = digits.startsWith('0') ? `250${digits.slice(1)}` : digits;
  return `https://wa.me/${international}`;
}

function SocialLink({ label, href, icon }) {
  if (!href) return null;
  return (
    <a className="owner-showcase__social" href={href} target="_blank" rel="noopener noreferrer">
      <Icon name={icon} className="h-4 w-4" />
      <span>{label}</span>
      <Icon name="chevron" className="h-3.5 w-3.5 owner-showcase__external" />
    </a>
  );
}

export default function OwnerShowcase() {
  const [profile, setProfile] = useState(DEFAULT_OWNER_PROFILE);
  const [open, setOpen] = useState(false);
  const [linkView, setLinkView] = useState('connect');
  const [galleryStart, setGalleryStart] = useState(0);
  const closeButton = useRef(null);
  const returnFocus = useRef(null);

  useEffect(() => {
    let active = true;
    const loadProfile = () => {
      get('/api/owner-profile')
        .then((response) => {
          if (active && response.data?.profile) {
            setProfile({ ...DEFAULT_OWNER_PROFILE, ...response.data.profile });
          }
        })
        .catch((error) => {
          if (active) console.error('Could not load the owner profile:', error);
        });
    };
    loadProfile();
    const unsubscribe = subscribeToOwnerProfileUpdates(loadProfile);
    return () => { active = false; unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      returnFocus.current?.focus();
    };
  }, [open]);

  const gallery = (Array.isArray(profile.gallery) ? profile.gallery : []).filter(Boolean);
  const galleryPageStart = Math.min(galleryStart, Math.max(0, gallery.length - 3));
  const visibleGallery = gallery.slice(galleryPageStart, galleryPageStart + 3);
  const socialLinks = [
    { label: 'WhatsApp', href: whatsappUrl(profile.whatsapp_number), icon: 'phone' },
    { label: 'Owner Instagram', href: profile.owner_instagram_url, icon: 'camera' },
    { label: 'CineNova Instagram', href: profile.cinenova_instagram_url, icon: 'camera' },
  ];

  return (
    <>
      <div className="owner-profile-fab-wrap">
        <button
          ref={returnFocus}
          type="button"
          className="owner-profile-fab"
          aria-label={`Open ${profile.name || 'owner'} profile`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <img src={profile.photo_url || DEFAULT_OWNER_PROFILE.photo_url} alt="" onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = DEFAULT_OWNER_PROFILE.photo_url;
          }} />
          <span className="owner-profile-fab__badge" aria-hidden="true" />
        </button>
        <span className="owner-profile-tooltip" aria-hidden="true">About the Creator</span>
      </div>

      {open && (
        <div className="owner-showcase-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            event.preventDefault();
            setOpen(false);
          }
        }}>
          <section className="owner-showcase-modal" role="dialog" aria-modal="true" aria-labelledby="owner-showcase-name">
            <button ref={closeButton} type="button" className="owner-showcase__close" aria-label="Close creator profile" onClick={() => setOpen(false)}>
              <Icon name="close" className="h-5 w-5" />
            </button>
            <div className="owner-showcase__header">
              <div className="owner-showcase__portrait-wrap">
                <img className="owner-showcase__portrait" src={profile.photo_url || DEFAULT_OWNER_PROFILE.photo_url} alt={`${profile.name} profile`} onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = DEFAULT_OWNER_PROFILE.photo_url;
                }} />
              </div>
              <p className="owner-showcase__eyebrow">CREATOR &amp; FOUNDER</p>
              <h2 id="owner-showcase-name">{profile.name}</h2>
              <p className="owner-showcase__bio">{profile.bio}</p>
            </div>

            {gallery.length > 0 && (
              <section className="owner-showcase__section" aria-label="Photo gallery">
                <div className="owner-showcase__gallery-heading">
                  <h3>Photo Gallery</h3>
                  {gallery.length > 3 && (
                    <div className="owner-showcase__gallery-controls">
                      <button type="button" aria-label="Previous gallery photos" disabled={galleryPageStart === 0}
                        onClick={() => setGalleryStart((current) => Math.max(0, current - 1))}>
                        <Icon name="chevron" className="h-4 w-4 owner-showcase__previous" />
                      </button>
                      <button type="button" aria-label="Next gallery photos" disabled={galleryPageStart >= gallery.length - 3}
                        onClick={() => setGalleryStart((current) => Math.min(gallery.length - 3, current + 1))}>
                        <Icon name="chevron" className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="owner-showcase__gallery">
                  {visibleGallery.map((image, index) => (
                    <img key={`${image}-${galleryPageStart + index}`} src={image} alt={`${profile.name}, gallery photo ${galleryPageStart + index + 1}`} loading="lazy" onError={(event) => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = DEFAULT_OWNER_PROFILE.photo_url;
                    }} />
                  ))}
                </div>
              </section>
            )}

            <div className="owner-showcase__tabs" role="group" aria-label="Creator links">
              <button type="button" aria-pressed={linkView === 'connect'} onClick={() => setLinkView('connect')}>Connect</button>
              <button type="button" aria-pressed={linkView === 'websites'} onClick={() => setLinkView('websites')}>Other Websites</button>
            </div>
            <section className="owner-showcase__links-panel" aria-label={linkView === 'connect' ? 'Social media accounts' : 'Other websites'}
              aria-live="polite">
              {linkView === 'connect' ? (
                socialLinks.length
                  ? <div className="owner-showcase__links">{socialLinks.map((item) => <SocialLink key={item.label} {...item} />)}</div>
                  : <p className="owner-showcase__empty">No social accounts added.</p>
              ) : (
                (profile.websites || []).length
                  ? <div className="owner-showcase__websites">{profile.websites.map((site, index) => (
                    <a key={`${site.title}-${index}`} href={site.url} target="_blank" rel="noopener noreferrer">
                      <span>{site.title}</span><Icon name="chevron" className="h-4 w-4" />
                    </a>
                  ))}</div>
                  : <p className="owner-showcase__empty">No website links added.</p>
              )}
            </section>
          </section>
        </div>
      )}
    </>
  );
}
