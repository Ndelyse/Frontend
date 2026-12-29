import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../lib/Icon';
import { useAuth } from '../lib/auth';
import { loadPlaybackPreferences, savePlaybackPreferences } from '../lib/playbackPreferences';
import { get, post } from '../lib/api';
import UserAvatar, { AVATAR_PRESETS, avatarPresetSource } from './UserAvatar';

const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const CROP_SIZE = 240;

export default function AccountModals({ modal, onClose, returnFocusRef }) {
  const auth = useAuth();
  const user = auth.user;
  const messageTabsId = useId();
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const fileInputRef = useRef(null);
  const cropCanvasRef = useRef(null);
  const cropDragRef = useRef(null);
  const cropUrlRef = useRef(null);
  const cropImageRef = useRef(null);
  const [settings, setSettings] = useState({
    name: '', email: '', currentPassword: '', newPassword: '', confirmNewPassword: '',
    autoplayNextEpisode: false, defaultVideoQuality: 'auto',
  });
  const [avatarValue, setAvatarValue] = useState(null);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [cropImage, setCropImage] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageTab, setMessageTab] = useState('updates');
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageError, setMessageError] = useState('');
  const [messageSuccess, setMessageSuccess] = useState('');
  const [updates, setUpdates] = useState([]);
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [updatesError, setUpdatesError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (modal !== 'settings' || !user) {
      if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
      cropUrlRef.current = null;
      cropImageRef.current = null;
      setCropImage(null);
      return;
    }
    setAvatarValue(user.avatar_url || null);
    setAvatarChanged(false);
    setActiveTab('profile');
    setSettings({
      name: user.name || '',
      email: user.email || '',
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
      ...loadPlaybackPreferences(),
    });
    setError('');
    setSuccess('');
  }, [modal, user?.id]);
  useEffect(() => () => {
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
  }, []);
  useEffect(() => {
    if (modal !== 'messages' || !user || !['updates', 'history'].includes(messageTab)) return undefined;
    let active = true;
    if (messageTab === 'updates') {
      setUpdates([]);
      setUpdatesLoading(true);
      setUpdatesError('');
      get('/api/updates?limit=20')
        .then((response) => {
          if (active) setUpdates(response.data?.updates || []);
        })
        .catch((requestError) => {
          if (active) setUpdatesError(requestError.message || 'Could not load movie updates.');
        })
        .finally(() => {
          if (active) setUpdatesLoading(false);
        });
    } else {
      setMessages([]);
      setMessagesLoading(true);
      setMessageError('');
      auth.markMessagesRead()
        .then(() => get('/api/messages'))
        .then((response) => {
          if (active) setMessages(response.data?.messages || []);
        })
        .catch((requestError) => {
          if (active) setMessageError(requestError.message || 'Could not load your messages.');
        })
        .finally(() => {
          if (active) setMessagesLoading(false);
        });
    }
    return () => { active = false; };
  }, [modal, messageTab, user?.id, auth.markMessagesRead]);
  useEffect(() => {
    const canvas = cropCanvasRef.current;
    const image = cropImageRef.current;
    if (!canvas || !image) return;
    const context = canvas.getContext('2d');
    const quarterTurn = Math.abs(rotation % 180) === 90;
    const rotatedWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
    const rotatedHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
    const scale = Math.max(CROP_SIZE / rotatedWidth, CROP_SIZE / rotatedHeight) * zoom;
    context.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
    context.save();
    context.translate(CROP_SIZE / 2 + cropOffset.x, CROP_SIZE / 2 + cropOffset.y);
    context.rotate((rotation * Math.PI) / 180);
    context.scale(scale, scale);
    context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
    context.restore();
  }, [cropImage, zoom, rotation, cropOffset]);

  useEffect(() => {
    if (!modal) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      const focusTarget = returnFocusRef?.current || previousFocus;
      if (focusTarget instanceof HTMLElement) focusTarget.focus();
    };
  }, [modal, onClose, returnFocusRef]);

  if (!modal || !user) return null;

  const saveSettings = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      if (settings.newPassword && !settings.currentPassword) {
        throw new Error('Enter your current password to set a new password.');
      }
      if ((settings.currentPassword || settings.confirmNewPassword) && !settings.newPassword) {
        throw new Error('Enter a new password to continue.');
      }
      if (settings.newPassword && settings.newPassword !== settings.confirmNewPassword) {
        throw new Error('The new passwords do not match.');
      }
      if (settings.newPassword && settings.newPassword.length < 8) {
        throw new Error('New password must be at least 8 characters.');
      }
      const formData = new FormData();
      formData.set('name', settings.name.trim());
      formData.set('currentPassword', settings.currentPassword);
      formData.set('newPassword', settings.newPassword);
      formData.set('confirmNewPassword', settings.confirmNewPassword);
      if (avatarChanged) formData.set('avatar', avatarValue || '');

      const response = await auth.saveAccountProfile(formData);
      setSettings((current) => ({
        ...current,
        name: response.data.user.name,
        email: response.data.user.email,
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      }));
      setAvatarValue(response.data.user.avatar_url || null);
      setAvatarChanged(false);
      const message = response.message || 'Your account settings were saved.';
      setSuccess(message);
      auth.notify(message);
    } catch (saveError) {
      setError(saveError.message || 'Could not save your account preferences.');
      auth.notify(saveError.message || 'Could not save your account settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePreference = (key, value) => {
    const next = { ...settings, [key]: value };
    try {
      const saved = savePlaybackPreferences(next);
      setSettings((current) => ({ ...current, ...saved }));
      auth.notify('Playback preferences saved.');
    } catch (storageError) {
      setError(storageError.message || 'Could not save playback preferences on this device.');
      auth.notify('Could not save playback preferences on this device.', 'error');
    }
  };

  const clearSelectedAvatar = () => {
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
    cropUrlRef.current = null;
    cropImageRef.current = null;
    setCropImage(null);
    setZoom(1);
    setRotation(0);
    setCropOffset({ x: 0, y: 0 });
  };

  const selectAvatar = (event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const validExtension = ['jpg', 'jpeg', 'png', 'webp'].includes(extension);
    if (!AVATAR_TYPES.has(file.type) || !validExtension) {
      const message = 'Choose a JPG, PNG, or WebP image.';
      setError(message);
      auth.notify(message, 'error');
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      const message = 'Image is too large. Please choose a photo under 2MB.';
      setError(message);
      auth.notify(message, 'error');
      return;
    }
    clearSelectedAvatar();
    const url = URL.createObjectURL(file);
    cropUrlRef.current = url;
    const image = new Image();
    image.onload = () => {
      cropImageRef.current = image;
      setCropImage(image);
    };
    image.onerror = () => {
      clearSelectedAvatar();
      const message = 'That photo could not be opened. Please choose another image.';
      setError(message);
      auth.notify(message, 'error');
    };
    image.src = url;
    setZoom(1);
    setRotation(0);
    setCropOffset({ x: 0, y: 0 });
    setError('');
  };

  const setPreset = (presetId) => {
    setAvatarValue(`preset:${presetId}`);
    setAvatarChanged(true);
    setError('');
  };

  const removeAvatar = () => {
    setAvatarValue(null);
    setAvatarChanged(true);
    setError('');
  };

  const cropAndUpload = async () => {
    const image = cropImageRef.current;
    if (!image) return;
    setUploadingAvatar(true);
    setError('');
    try {
      const output = document.createElement('canvas');
      output.width = 256;
      output.height = 256;
      const context = output.getContext('2d');
      const quarterTurn = Math.abs(rotation % 180) === 90;
      const rotatedWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
      const rotatedHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
      const scale = Math.max(CROP_SIZE / rotatedWidth, CROP_SIZE / rotatedHeight) * zoom * (256 / CROP_SIZE);
      context.translate(128 + cropOffset.x * (256 / CROP_SIZE), 128 + cropOffset.y * (256 / CROP_SIZE));
      context.rotate((rotation * Math.PI) / 180);
      context.scale(scale, scale);
      context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
      const blob = await new Promise((resolve, reject) => {
        output.toBlob((result) => result ? resolve(result) : reject(new Error('Could not prepare the cropped photo.')), 'image/webp', 0.88);
      });
      if (blob.size > MAX_AVATAR_SIZE) throw new Error('The cropped photo is too large. Please choose a smaller image.');
      const formData = new FormData();
      formData.set('name', settings.name.trim());
      formData.set('avatar', blob, 'avatar.webp');
      const response = await auth.saveAccountProfile(formData);
      setAvatarValue(response.data.user.avatar_url || null);
      setAvatarChanged(false);
      clearSelectedAvatar();
      const message = 'Your profile photo was uploaded.';
      setSuccess(message);
      auth.notify(message);
    } catch (uploadError) {
      setError(uploadError.message || 'The profile photo could not be uploaded.');
      auth.notify(uploadError.message || 'The profile photo could not be uploaded.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const dragCrop = (event) => {
    if (!cropDragRef.current) return;
    const image = cropImageRef.current;
    if (!image) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const quarterTurn = Math.abs(rotation % 180) === 90;
    const rotatedWidth = quarterTurn ? image.naturalHeight : image.naturalWidth;
    const rotatedHeight = quarterTurn ? image.naturalWidth : image.naturalHeight;
    const scale = Math.max(CROP_SIZE / rotatedWidth, CROP_SIZE / rotatedHeight) * zoom;
    const maxX = Math.max(0, (rotatedWidth * scale - CROP_SIZE) / 2);
    const maxY = Math.max(0, (rotatedHeight * scale - CROP_SIZE) / 2);
    const factor = CROP_SIZE / bounds.width;
    const x = cropDragRef.current.x + (event.clientX - cropDragRef.current.pointerX) * factor;
    const y = cropDragRef.current.y + (event.clientY - cropDragRef.current.pointerY) * factor;
    setCropOffset({
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    });
    setError('');
  };

  const confirmLogout = async () => {
    setError('');
    setLoggingOut(true);
    try {
      await auth.logout();
      onClose();
    } catch (logoutError) {
      setError(logoutError.message || 'Could not log out. Please try again.');
      setLoggingOut(false);
    }
  };

  const sendAdminMessage = async (event) => {
    event.preventDefault();
    const message = messageDraft.trim();
    if (!message || sendingMessage) return;
    setSendingMessage(true);
    setMessageError('');
    setMessageSuccess('');
    try {
      const response = await post('/api/messages', { message });
      setMessageDraft('');
      setMessageSuccess(response.message || 'Your message was sent to the admin.');
      setMessageTab('history');
    } catch (sendError) {
      setMessageError(sendError.message || 'Could not send your message.');
    } finally {
      setSendingMessage(false);
    }
  };

  const confirmDismiss = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    const isAdmin = user.role === 'admin';
    try {
      if (isAdmin) {
        await post('/api/admin/messages', { action: 'delete', item_type: deleteTarget.type, id: deleteTarget.item.id });
      } else {
        await post('/api/messages', { action: 'dismiss', item_type: deleteTarget.type, id: deleteTarget.item.id });
      }
      if (deleteTarget.type === 'update') setUpdates((current) => current.filter((item) => item.id !== deleteTarget.item.id));
      else setMessages((current) => current.filter((item) => item.id !== deleteTarget.item.id));
      setDeleteTarget(null);
      auth.notify(isAdmin ? 'Item deleted.' : 'Item hidden from your inbox.');
      await auth.refreshUnread();
    } catch (deleteError) {
      setMessageError(deleteError.message || 'Could not remove this item.');
    } finally {
      setDeleting(false);
    }
  };

  const title = modal === 'profile' ? 'View Profile' : modal === 'messages' ? 'Your Inbox' : modal === 'settings' ? 'Settings' : 'Log out';
  const closeOnBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return createPortal(
    <div className="cn-account-modal-backdrop" onMouseDown={closeOnBackdrop}>
      <section
        ref={dialogRef}
        className={`cn-account-modal${modal === 'settings' ? ' is-settings' : ''}${modal === 'messages' ? ' is-messages' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cn-account-modal-title"
      >
        <button ref={closeButtonRef} type="button" className="cn-account-modal__close" aria-label="Close dialog" disabled={modal === 'logout' && loggingOut} onClick={onClose}>
          <Icon name="close" className="w-4 h-4" />
        </button>
        <div className="cn-account-modal__eyebrow">CineNova account</div>
        <h2 id="cn-account-modal-title" className="cn-account-modal__title">{title}</h2>

        {modal === 'profile' && (
          <div className="cn-account-profile">
            <UserAvatar user={user} size={68} className="cn-account-profile__avatar" />
            <div className="cn-account-profile__details">
              <h3>{user.name || user.username}</h3>
              <p>{user.email}</p>
              <span className="cn-account-profile__status">
                <span className={user.status === 'suspended' ? 'is-suspended' : ''} aria-hidden="true" />
                {user.status === 'suspended' ? 'Suspended' : 'Active'}
              </span>
            </div>
          </div>
        )}

        {modal === 'messages' && (
          <div className="cn-account-messages">
            <div className="cn-account-messages__tabs" role="tablist" aria-label="Inbox sections">
              <button id={`${messageTabsId}-updates-tab`} type="button" role="tab" aria-selected={messageTab === 'updates'} aria-controls={`${messageTabsId}-panel`}
                className={messageTab === 'updates' ? 'is-active' : ''} onClick={() => { setMessageError(''); setMessageSuccess(''); setMessageTab('updates'); }}>Latest Movie Updates</button>
              <button id={`${messageTabsId}-compose-tab`} type="button" role="tab" aria-selected={messageTab === 'compose'} aria-controls={`${messageTabsId}-panel`}
                className={messageTab === 'compose' ? 'is-active' : ''} onClick={() => { setMessageError(''); setMessageSuccess(''); setMessageTab('compose'); }}>Message Admin</button>
              <button id={`${messageTabsId}-history-tab`} type="button" role="tab" aria-selected={messageTab === 'history'} aria-controls={`${messageTabsId}-panel`}
                className={messageTab === 'history' ? 'is-active' : ''} onClick={() => { setMessageError(''); setMessageSuccess(''); setMessageTab('history'); }}>
                <span>Messages</span>{auth.unreadMessages > 0 && <span className="cn-account-unread-badge" aria-label={`${auth.unreadMessages} unread messages`}>{auth.unreadMessages > 99 ? '99+' : auth.unreadMessages}</span>}
              </button>
            </div>
            <section id={`${messageTabsId}-panel`} className="cn-account-messages__panel" role="tabpanel"
              aria-labelledby={`${messageTabsId}-${messageTab === 'compose' ? 'compose' : messageTab === 'history' ? 'history' : 'updates'}-tab`}>
              {messageError && <div className="cn-account-modal__message is-error" role="alert">{messageError}</div>}
              {messageSuccess && <div className="cn-account-modal__message is-success" role="status">{messageSuccess}</div>}
              {messageTab === 'updates' && (
                <div className="cn-account-messages__content" aria-live="polite">
                  <p className="cn-account-modal__description">The latest news and movie updates from CineNova.</p>
                  {updatesError && <div className="cn-account-modal__message is-error" role="alert">{updatesError}</div>}
                  {updatesLoading ? <p className="cn-account-messages__empty" role="status">Loading updates…</p>
                    : updates.length ? (
                      <div className="cn-account-messages__list">
                        {updates.map((item) => (
                          <article className="cn-account-messages__item" key={item.id}>
                            <button type="button" className="cn-account-message-delete" aria-label={`${user.role === 'admin' ? 'Delete' : 'Dismiss'} movie update`} onClick={() => setDeleteTarget({ type: 'update', item })}>
                              <Icon name="trash" className="w-4 h-4" />
                            </button>
                            <time>{new Date(item.created_at).toLocaleString()}</time>
                            {item.movie_title && <h3>{item.movie_title}</h3>}
                            <p>{item.message}</p>
                          </article>
                        ))}
                      </div>
                    ) : !updatesError ? <p className="cn-account-messages__empty">No movie updates yet. Check back soon.</p> : null}
                </div>
              )}
              {messageTab === 'compose' && (
                <form className="cn-account-message-form" onSubmit={sendAdminMessage}>
                  <p className="cn-account-modal__description">Send a private message directly to the CineNova admin.</p>
                  <label htmlFor={`${messageTabsId}-message`} className="cn-account-message-form__label">Your message</label>
                  <textarea id={`${messageTabsId}-message`} value={messageDraft} maxLength={1000} rows={5} required
                    placeholder="Write your message…" onChange={(event) => setMessageDraft(event.target.value)} />
                  <div className="cn-account-message-form__footer">
                    <span>{messageDraft.length}/1000</span>
                    <button type="submit" className="cn-account-modal__primary" disabled={sendingMessage || !messageDraft.trim()}>
                      {sendingMessage ? 'Sending…' : 'Send message'}
                    </button>
                  </div>
                </form>
              )}
              {messageTab === 'history' && (
                <div className="cn-account-messages__content" aria-live="polite">
                  <p className="cn-account-modal__description">Your conversation with the CineNova admin.</p>
                  {messagesLoading ? <p className="cn-account-messages__empty" role="status">Loading conversation…</p>
                    : messages.length ? (
                      <div className="cn-account-messages__list">
                        {messages.map((item) => (
                          <article className={`cn-account-messages__item${item.sender === 'user' ? ' is-reply' : ''}`} key={item.id}>
                            <button type="button" className="cn-account-message-delete" aria-label={`${user.role === 'admin' ? 'Delete' : 'Dismiss'} message`} onClick={() => setDeleteTarget({ type: 'message', item })}>
                              <Icon name="trash" className="w-4 h-4" />
                            </button>
                            <div className="cn-account-messages__meta">
                              <strong>{item.sender === 'admin' ? 'CineNova Admin' : 'You'}</strong>
                              <time>{new Date(item.timestamp).toLocaleString()}</time>
                            </div>
                            <p>{item.message}</p>
                          </article>
                        ))}
                      </div>
                    ) : <p className="cn-account-messages__empty">No messages in your conversation yet.</p>}
                </div>
              )}
            </section>
          </div>
        )}

        {modal === 'settings' && (
          <form className="cn-account-settings" onSubmit={saveSettings}>
            {error && <div className="cn-account-modal__message is-error" role="alert">{error}</div>}
            {success && <div className="cn-account-modal__message is-success" role="status">{success}</div>}
            {cropImage ? (
              <div className="cn-avatar-crop">
                <div className="cn-avatar-crop__heading">
                  <div><strong>Adjust your photo</strong><span>Drag to reposition</span></div>
                  <div className="cn-account-settings__avatar-wrap">
                    <UserAvatar user={{ ...user, avatar_url: avatarValue }} size={36} className="cn-account-settings__avatar" />
                    {uploadingAvatar && <span className="cn-account-settings__loader" role="status" aria-label="Uploading avatar" />}
                  </div>
                </div>
                <canvas
                  ref={cropCanvasRef}
                  className="cn-avatar-crop__canvas"
                  width={CROP_SIZE}
                  height={CROP_SIZE}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    cropDragRef.current = { pointerX: event.clientX, pointerY: event.clientY, x: cropOffset.x, y: cropOffset.y };
                  }}
                  onPointerMove={dragCrop}
                  onPointerUp={() => { cropDragRef.current = null; }}
                  onPointerCancel={() => { cropDragRef.current = null; }}
                  aria-label="Drag the photo to adjust the circular crop"
                />
                <label className="cn-avatar-crop__zoom"><span>Zoom</span>
                  <input type="range" min="1" max="3" step=".01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
                </label>
                <div className="cn-avatar-crop__actions">
                  <button type="button" className="cn-account-modal__secondary" onClick={() => setRotation((value) => (value + 90) % 360)}>
                    <Icon name="rotate" className="w-4 h-4" /> Rotate 90°
                  </button>
                  <span />
                  <button type="button" className="cn-account-modal__secondary" disabled={uploadingAvatar} onClick={clearSelectedAvatar}>Cancel</button>
                  <button type="button" className="cn-account-modal__primary" disabled={uploadingAvatar} onClick={cropAndUpload}>
                    {uploadingAvatar ? 'Uploading…' : 'Crop & Upload'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="cn-account-settings__tabs" role="tablist" aria-label="Settings sections">
                  <button type="button" role="tab" aria-selected={activeTab === 'profile'} className={activeTab === 'profile' ? 'is-active' : ''} onClick={() => setActiveTab('profile')}>Profile &amp; Photo</button>
                  <button type="button" role="tab" aria-selected={activeTab === 'security'} className={activeTab === 'security' ? 'is-active' : ''} onClick={() => setActiveTab('security')}>Security &amp; Playback</button>
                </div>
                {activeTab === 'profile' ? (
                  <div className="cn-account-settings__panel" role="tabpanel">
                    <div className="cn-account-settings__photo">
                      <div className="cn-account-settings__avatar-wrap">
                        <UserAvatar user={{ ...user, name: settings.name || user.name, avatar_url: avatarValue }} size={76} className="cn-account-settings__avatar" />
                        <button type="button" className="cn-account-settings__camera" onClick={() => fileInputRef.current?.click()} aria-label="Upload a profile photo">
                          <Icon name="camera" className="w-4 h-4" />
                        </button>
                        {uploadingAvatar && <span className="cn-account-settings__loader" role="status" aria-label="Uploading avatar" />}
                      </div>
                      <div className="cn-account-settings__photo-copy">
                        <strong>Profile picture</strong>
                        <p>Choose a cinema avatar or upload a JPG, PNG, or WebP under 2MB.</p>
                        <input ref={fileInputRef} className="cn-account-settings__file" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={selectAvatar} />
                        <button type="button" className="cn-account-settings__change-photo" onClick={() => fileInputRef.current?.click()}>
                          <Icon name="upload" className="w-4 h-4" /> Upload Custom Photo
                        </button>
                        {avatarValue && <button type="button" className="cn-account-settings__remove-photo" onClick={removeAvatar}>Remove Photo</button>}
                      </div>
                    </div>
                    <div className="cn-account-settings__preset-block">
                      <strong>Choose Avatar</strong>
                      <div className="cn-account-settings__presets">
                        {AVATAR_PRESETS.map((preset) => (
                          <button key={preset.id} type="button" title={preset.label} aria-label={preset.label} aria-pressed={avatarValue === `preset:${preset.id}`}
                            className={avatarValue === `preset:${preset.id}` ? 'is-selected' : ''} onClick={() => setPreset(preset.id)}>
                            <img src={avatarPresetSource(`preset:${preset.id}`)} alt="" />
                            <span>{preset.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="cn-account-settings__profile-fields">
                      <label><span>Display Name</span>
                        <input autoComplete="name" maxLength={120} required value={settings.name}
                          onChange={(event) => setSettings((current) => ({ ...current, name: event.target.value }))} />
                      </label>
                      <label><span>Email Address</span>
                        <input type="email" autoComplete="email" value={settings.email} readOnly disabled />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="cn-account-settings__panel cn-account-settings__security" role="tabpanel">
                    {user.has_password ? (
                      <fieldset className="cn-account-settings__password">
                        <legend>Change password</legend>
                        <label><span>Current password</span>
                          <input type="password" autoComplete="current-password" value={settings.currentPassword}
                            onChange={(event) => setSettings((current) => ({ ...current, currentPassword: event.target.value }))} />
                        </label>
                        <label><span>New password</span>
                          <input type="password" autoComplete="new-password" value={settings.newPassword}
                            onChange={(event) => setSettings((current) => ({ ...current, newPassword: event.target.value }))} />
                        </label>
                        <label><span>Confirm new password</span>
                          <input type="password" autoComplete="new-password" value={settings.confirmNewPassword}
                            onChange={(event) => setSettings((current) => ({ ...current, confirmNewPassword: event.target.value }))} />
                        </label>
                      </fieldset>
                    ) : <p className="cn-account-modal__description">You signed in with Google. Password changes are managed by Google.</p>}
                    <fieldset className="cn-account-settings__playback">
                      <legend>Playback preferences</legend>
                      <label className="cn-account-settings__toggle"><span>Autoplay Next Episode</span>
                        <input type="checkbox" checked={settings.autoplayNextEpisode} onChange={(event) => changePreference('autoplayNextEpisode', event.target.checked)} />
                      </label>
                      <label className="cn-account-settings__quality"><span>Default Video Quality</span>
                        <select value={settings.defaultVideoQuality} onChange={(event) => changePreference('defaultVideoQuality', event.target.value)}>
                          <option value="auto">Auto</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="480p">480p</option>
                        </select>
                      </label>
                    </fieldset>
                  </div>
                )}
              </>
            )}
            {!cropImage && <button type="submit" className="cn-account-modal__primary" disabled={saving || uploadingAvatar}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            }
          </form>
        )}

        {modal === 'logout' && (
          <div className="cn-account-logout">
            <p className="cn-account-modal__description">Are you sure you want to log out?</p>
            {error && <div className="cn-account-modal__message is-error" role="alert">{error}</div>}
            <div className="cn-account-logout__actions">
              <button type="button" className="cn-account-modal__secondary" disabled={loggingOut} onClick={onClose}>Cancel</button>
              <button type="button" className="cn-account-modal__primary is-danger" disabled={loggingOut} onClick={confirmLogout}>
                {loggingOut ? 'Logging out…' : 'Logout'}
              </button>
            </div>
          </div>
        )}
        {deleteTarget && (
          <div className="cn-account-confirm-backdrop" role="presentation">
            <section className="cn-account-confirm" role="alertdialog" aria-modal="true" aria-labelledby={`${messageTabsId}-confirm-title`}>
              <span className="cn-account-confirm__icon"><Icon name="trash" className="w-5 h-5" /></span>
              <h3 id={`${messageTabsId}-confirm-title`}>{user.role === 'admin' ? 'Delete this item?' : 'Hide this item?'}</h3>
              <p>{user.role === 'admin' ? 'This permanently removes the item for everyone.' : 'This only removes the item from your own inbox.'}</p>
              <div className="cn-account-confirm__actions">
                <button type="button" className="cn-account-modal__secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="cn-account-modal__primary is-danger" disabled={deleting} onClick={confirmDismiss}>{deleting ? 'Removing…' : user.role === 'admin' ? 'Delete' : 'Hide'}</button>
              </div>
            </section>
          </div>
        )}
      </section>
    </div>,
    document.body,
  );
}
