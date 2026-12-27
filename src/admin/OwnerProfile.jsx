import { useEffect, useRef, useState } from 'react';
import AdminLayout, { useFlash } from './AdminLayout';
import Icon from '../lib/Icon';
import { get, post, notifyOwnerProfileUpdated } from '../lib/api';
import { DEFAULT_OWNER_PROFILE } from '../lib/ownerProfile';

function editableProfile(profile = DEFAULT_OWNER_PROFILE) {
  const source = profile && typeof profile === 'object' ? profile : {};
  const text = (value, fallback = '') => (value == null ? fallback : String(value));
  return {
    ...DEFAULT_OWNER_PROFILE,
    ...source,
    name: text(source.name, DEFAULT_OWNER_PROFILE.name),
    bio: text(source.bio, DEFAULT_OWNER_PROFILE.bio),
    photo_url: text(source.photo_url, DEFAULT_OWNER_PROFILE.photo_url),
    whatsapp_number: text(source.whatsapp_number, DEFAULT_OWNER_PROFILE.whatsapp_number),
    owner_instagram_url: text(source.owner_instagram_url, DEFAULT_OWNER_PROFILE.owner_instagram_url),
    cinenova_instagram_url: text(source.cinenova_instagram_url, DEFAULT_OWNER_PROFILE.cinenova_instagram_url),
    gallery: (Array.isArray(source.gallery) ? source.gallery : DEFAULT_OWNER_PROFILE.gallery)
      .filter(Boolean)
      .map((url) => ({ url: String(url), file: null, previewUrl: '', zoom: 1, rotation: 0 })),
    websites: Array.isArray(source.websites) ? source.websites.map((site) => ({
      title: text(site?.title),
      url: text(site?.url),
    })) : DEFAULT_OWNER_PROFILE.websites.map((site) => ({ ...site })),
  };
}

function ImageTransformControls({ label, zoom, onZoomChange, onRotate }) {
  return (
    <div className="owner-admin-transform-controls">
      <label className="owner-admin-zoom-label">
        <span>{label} Zoom</span><output>{Math.round(zoom * 100)}%</output>
      </label>
      <input type="range" min="1" max="2" step="0.05" value={zoom}
        aria-label={`${label} zoom`} onChange={(event) => onZoomChange(Number(event.target.value))} />
      <div className="owner-admin-rotate-actions">
        <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm"
          aria-label={`Rotate ${label.toLowerCase()} left 90 degrees`} onClick={() => onRotate(-90)}>Rotate -90°</button>
        <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm"
          aria-label={`Rotate ${label.toLowerCase()} right 90 degrees`} onClick={() => onRotate(90)}>Rotate +90°</button>
      </div>
    </div>
  );
}

export async function frameUploadedPhoto(file, zoom, rotation, verticalFocus) {
  const normalizedRotation = ((rotation % 360) + 360) % 360;
  if (zoom === 1 && normalizedRotation === 0) return file;
  if (typeof createImageBitmap !== 'function') {
    throw new Error('This browser cannot process image rotation and zoom. Try a current browser.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sourceX = (bitmap.width - side) / 2;
    const sourceY = (bitmap.height - side) * verticalFocus;
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the image editor canvas.');

    context.fillStyle = '#101013';
    context.fillRect(0, 0, size, size);
    context.translate(size / 2, size / 2);
    context.rotate((normalizedRotation * Math.PI) / 180);
    context.scale(zoom, zoom);
    context.drawImage(bitmap, sourceX, sourceY, side, side, -size / 2, -size / 2, size, size);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Could not export the framed image.'));
      }, 'image/jpeg', 0.9);
    });
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'profile-photo';
    return new File([blob], `${baseName}-framed.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } finally {
    bitmap.close?.();
  }
}

function OwnerProfileInner() {
  const flash = useFlash();
  const [profile, setProfile] = useState(() => editableProfile());
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoZoom, setPhotoZoom] = useState(1);
  const [photoRotation, setPhotoRotation] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const objectUrls = useRef(new Set());

  const createPreview = (file) => {
    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    return url;
  };
  const releasePreview = (url) => {
    if (!url || !objectUrls.current.has(url)) return;
    URL.revokeObjectURL(url);
    objectUrls.current.delete(url);
  };

  useEffect(() => {
    let active = true;
    get('/api/admin/owner-profile')
      .then((response) => {
        if (active && response.data?.profile) setProfile(editableProfile(response.data.profile));
      })
      .catch((error) => {
        if (active) flash('error', error.message || 'Could not load the owner profile.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [flash]);

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current.clear();
  }, []);

  const setField = (field) => (event) => {
    const value = event.target.value;
    setProfile((current) => ({ ...current, [field]: value }));
  };
  const selectMainPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    releasePreview(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(createPreview(file));
    setPhotoZoom(1);
    setPhotoRotation(0);
  };
  const changePhotoUrl = (event) => {
    releasePreview(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    setPhotoZoom(1);
    setPhotoRotation(0);
    setProfile((current) => ({ ...current, photo_url: event.target.value }));
  };
  const addGalleryPhoto = () => setProfile((current) => ({
    ...current,
    gallery: [...current.gallery, { url: '', file: null, previewUrl: '', zoom: 1, rotation: 0 }],
  }));
  const updateGalleryPhoto = (index, field, value) => setProfile((current) => ({
    ...current,
    gallery: current.gallery.map((photo, itemIndex) => (
      itemIndex === index ? { ...photo, [field]: value } : photo
    )),
  }));
  const changeGalleryUrl = (index, value) => {
    const oldPreview = profile.gallery[index]?.previewUrl;
    releasePreview(oldPreview);
    setProfile((current) => ({
      ...current,
      gallery: current.gallery.map((photo, itemIndex) => (
        itemIndex === index
          ? { ...photo, url: value, file: null, previewUrl: '', zoom: 1, rotation: 0 }
          : photo
      )),
    }));
  };
  const selectGalleryPhoto = (index, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    releasePreview(profile.gallery[index]?.previewUrl);
    const previewUrl = createPreview(file);
    setProfile((current) => ({
      ...current,
      gallery: current.gallery.map((photo, itemIndex) => (
        itemIndex === index
          ? { ...photo, file, previewUrl, zoom: 1, rotation: 0 }
          : photo
      )),
    }));
  };
  const removeGalleryPhoto = (index) => {
    releasePreview(profile.gallery[index]?.previewUrl);
    setProfile((current) => ({
      ...current,
      gallery: current.gallery.filter((_, itemIndex) => itemIndex !== index),
    }));
  };
  const addWebsite = () => setProfile((current) => ({
    ...current, websites: [...current.websites, { title: '', url: '' }],
  }));
  const updateWebsite = (index, key, value) => setProfile((current) => ({
    ...current,
    websites: current.websites.map((site, itemIndex) => (
      itemIndex === index ? { ...site, [key]: value } : site
    )),
  }));
  const removeWebsite = (index) => setProfile((current) => ({
    ...current, websites: current.websites.filter((_, itemIndex) => itemIndex !== index),
  }));

  const uploadImage = async (file, zoom, rotation, verticalFocus) => {
    const data = new FormData();
    data.append('kind', 'poster');
    data.append('file', await frameUploadedPhoto(file, zoom, rotation, verticalFocus));
    const response = await post('/api/admin/upload', data);
    if (!response.data?.url) throw new Error('Image upload completed without returning an image URL.');
    return response.data.url;
  };
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const photoUrl = photoFile
        ? await uploadImage(photoFile, photoZoom, photoRotation, 0.12)
        : profile.photo_url.trim();
      const gallery = await Promise.all(profile.gallery.map(async (photo) => (
        photo.file ? uploadImage(photo.file, photo.zoom, photo.rotation, 0.5) : photo.url.trim()
      )));
      const payload = {
        name: profile.name.trim(),
        bio: profile.bio.trim(),
        photo_url: photoUrl,
        gallery: JSON.stringify(gallery.filter(Boolean)),
        whatsapp_number: profile.whatsapp_number.trim(),
        owner_instagram_url: profile.owner_instagram_url.trim(),
        cinenova_instagram_url: profile.cinenova_instagram_url.trim(),
        websites: JSON.stringify(profile.websites),
      };
      const response = await post('/api/admin/owner-profile', payload);
      if (!response.data?.profile) throw new Error('Owner profile save returned no profile data.');
      releasePreview(photoPreview);
      profile.gallery.forEach((photo) => releasePreview(photo.previewUrl));
      setPhotoFile(null);
      setPhotoPreview('');
      setPhotoZoom(1);
      setPhotoRotation(0);
      setProfile(editableProfile(response.data.profile));
      notifyOwnerProfileUpdated();
      flash('success', 'Owner profile saved.');
    } catch (error) {
      flash('error', error.message || 'Could not save the owner profile.');
    } finally {
      setSaving(false);
    }
  };

  const mainPreview = photoPreview || profile.photo_url || DEFAULT_OWNER_PROFILE.photo_url;
  const rotateMainPhoto = (degrees) => setPhotoRotation((current) => (current + degrees + 360) % 360);
  const rotateGalleryPhoto = (index, degrees) => setProfile((current) => ({
    ...current,
    gallery: current.gallery.map((photo, itemIndex) => (
      itemIndex === index
        ? { ...photo, rotation: (photo.rotation + degrees + 360) % 360 }
        : photo
    )),
  }));

  return (
    <AdminLayout active="owner-profile" title="Owner Profile" subtitle="Manage the public creator showcase and profile photos">
      <div className="admin-panel owner-profile-panel">
        <div className="admin-panel-head">
          <span className="admin-panel-title">Creator Info</span>
          <span className="admin-panel-subtitle">Changes appear on the public profile button after saving.</span>
        </div>
        {loading ? <div className="admin-panel-body"><p role="status">Loading owner profile…</p></div> : (
          <form className="admin-panel-body owner-profile-form" onSubmit={save}>
            <section className="owner-admin-photo">
              <div className="owner-admin-photo__preview">
                <div className="owner-admin-photo__avatar">
                  <img src={mainPreview} alt="Main profile preview" style={photoFile ? {
                    transform: `rotate(${photoRotation}deg) scale(${photoZoom})`,
                  } : undefined} onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = DEFAULT_OWNER_PROFILE.photo_url;
                  }} />
                </div>
                {photoFile && (
                  <ImageTransformControls label="Main photo" zoom={photoZoom}
                    onZoomChange={setPhotoZoom} onRotate={rotateMainPhoto} />
                )}
              </div>
              <div className="owner-admin-photo__fields">
                <div className="admin-field">
                  <label className="admin-label" htmlFor="owner-photo-url">Main profile photo URL</label>
                  <input id="owner-photo-url" className="admin-input" type="text" value={profile.photo_url}
                    onChange={changePhotoUrl} placeholder="/images/owner.png or https://…" />
                </div>
                <div className="admin-field">
                  <label className="admin-label" htmlFor="owner-photo-file">Upload or replace main photo</label>
                  <input id="owner-photo-file" className="admin-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={selectMainPhoto} />
                </div>
                <p className="owner-admin-help">Uploaded photos can be zoomed and rotated in the preview before saving.</p>
              </div>
            </section>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label className="admin-label" htmlFor="owner-name">Owner name</label>
                <input id="owner-name" className="admin-input" maxLength={120} required value={profile.name} onChange={setField('name')} />
              </div>
              <div className="admin-field">
                <label className="admin-label" htmlFor="owner-whatsapp">WhatsApp number</label>
                <input id="owner-whatsapp" className="admin-input" maxLength={40} value={profile.whatsapp_number} onChange={setField('whatsapp_number')} />
              </div>
            </div>
            <div className="admin-field">
              <label className="admin-label" htmlFor="owner-bio">Role / Bio</label>
              <textarea id="owner-bio" className="admin-textarea" rows={3} maxLength={400} value={profile.bio} onChange={setField('bio')} />
            </div>

            <section className="owner-admin-section">
              <div className="owner-admin-section__heading">
                <div><h3>Photo Gallery</h3><p>Paste a URL or upload a photo; each thumbnail previews immediately.</p></div>
                <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={addGalleryPhoto} disabled={profile.gallery.length >= 20}><Icon name="plus" className="h-4 w-4" /> Add Photo</button>
              </div>
              {profile.gallery.map((photo, index) => (
                <div className="owner-admin-gallery-row" key={`gallery-${index}`}>
                  <div className="owner-admin-gallery-preview">
                    {photo.previewUrl || photo.url
                      ? <img src={photo.previewUrl || photo.url} alt={`Gallery photo ${index + 1} preview`}
                        style={photo.file ? { transform: `rotate(${photo.rotation}deg) scale(${photo.zoom})` } : undefined}
                        onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = DEFAULT_OWNER_PROFILE.photo_url;
                      }} />
                      : <Icon name="camera" className="h-5 w-5" />}
                  </div>
                  <div className="owner-admin-gallery-fields">
                    <div className="admin-field">
                      <label className="admin-label" htmlFor={`owner-gallery-url-${index}`}>Photo URL</label>
                      <input id={`owner-gallery-url-${index}`} className="admin-input" type="text" value={photo.url}
                        onChange={(event) => changeGalleryUrl(index, event.target.value)} placeholder="https://… or /uploads/posters/…" />
                    </div>
                    <div className="admin-field">
                      <label className="admin-label" htmlFor={`owner-gallery-file-${index}`}>Replace with upload</label>
                      <input id={`owner-gallery-file-${index}`} className="admin-input" type="file" accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => selectGalleryPhoto(index, event)} />
                    </div>
                  </div>
                  <button type="button" className="admin-icon-btn admin-icon-btn--danger owner-admin-remove"
                    aria-label={`Remove gallery photo ${index + 1}`} onClick={() => removeGalleryPhoto(index)}>
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                  {photo.file && (
                    <ImageTransformControls label={`Gallery photo ${index + 1}`} zoom={photo.zoom}
                      onZoomChange={(zoom) => updateGalleryPhoto(index, 'zoom', zoom)}
                      onRotate={(degrees) => rotateGalleryPhoto(index, degrees)} />
                  )}
                </div>
              ))}
            </section>

            <section className="owner-admin-section">
              <div className="owner-admin-section__heading"><div><h3>Social Media</h3><p>External links open in a new tab.</p></div></div>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label className="admin-label" htmlFor="owner-instagram">Owner Instagram URL</label>
                  <input id="owner-instagram" className="admin-input" type="url" value={profile.owner_instagram_url} onChange={setField('owner_instagram_url')} />
                </div>
                <div className="admin-field">
                  <label className="admin-label" htmlFor="cinenova-instagram">CineNova Instagram URL</label>
                  <input id="cinenova-instagram" className="admin-input" type="url" value={profile.cinenova_instagram_url} onChange={setField('cinenova_instagram_url')} />
                </div>
              </div>
            </section>

            <section className="owner-admin-section">
              <div className="owner-admin-section__heading">
                <div><h3>Other Websites</h3><p>Add or remove website cards in the public profile.</p></div>
                <button type="button" className="admin-btn admin-btn-ghost admin-btn-sm" onClick={addWebsite} disabled={profile.websites.length >= 12}><Icon name="plus" className="h-4 w-4" /> Add Website</button>
              </div>
              {profile.websites.map((site, index) => (
                <div className="owner-admin-website-row" key={`website-${index}`}>
                  <div className="admin-field">
                    <label className="admin-label" htmlFor={`owner-site-title-${index}`}>Link title</label>
                    <input id={`owner-site-title-${index}`} className="admin-input" value={site.title} onChange={(event) => updateWebsite(index, 'title', event.target.value)} />
                  </div>
                  <div className="admin-field">
                    <label className="admin-label" htmlFor={`owner-site-url-${index}`}>Website URL</label>
                    <input id={`owner-site-url-${index}`} className="admin-input" type="url" value={site.url} onChange={(event) => updateWebsite(index, 'url', event.target.value)} />
                  </div>
                  <button type="button" className="admin-icon-btn admin-icon-btn--danger owner-admin-remove"
                    aria-label={`Remove website ${index + 1}`} onClick={() => removeWebsite(index)}>
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </section>

            <div className="owner-admin-submit">
              <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save Owner Profile'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}

export default function OwnerProfile() {
  return <OwnerProfileInner />;
}
