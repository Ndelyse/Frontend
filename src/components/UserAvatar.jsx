import { useEffect, useState } from 'react';

export const AVATAR_PRESETS = [
  { id: 'film-director', label: 'Film Director', colors: ['#ff8a3d', '#7a2415'], icon: '🎬' },
  { id: 'sci-fi-hero', label: 'Sci-Fi Hero', colors: ['#39d5ff', '#132e6e'], icon: '✦' },
  { id: 'action-star', label: 'Action Star', colors: ['#f74d3c', '#671c2c'], icon: '★' },
  { id: 'popcorn-lover', label: 'Popcorn Lover', colors: ['#ffd34f', '#b94420'], icon: '▧' },
  { id: 'retro-cinema', label: 'Retro Cinema', colors: ['#de6d9b', '#45234f'], icon: '✦' },
  { id: 'neon-cyberpunk', label: 'Neon Cyberpunk', colors: ['#e45dff', '#152966'], icon: '⌁' },
  { id: 'anime-cinephile', label: 'Anime Cinephile', colors: ['#4ee1b3', '#124e59'], icon: '✧' },
  { id: 'vip-critic', label: 'VIP Critic', colors: ['#dfc27c', '#45311f'], icon: '★' },
];

export function avatarPresetSource(value) {
  if (typeof value !== 'string' || !value.startsWith('preset:')) return value || '';
  const preset = AVATAR_PRESETS.find((item) => item.id === value.slice(7));
  if (!preset) return '';
  const [first, second] = preset.colors;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${first}"/><stop offset="1" stop-color="${second}"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><circle cx="64" cy="54" r="26" fill="#f4c7a1"/><path d="M35 54c0-21 12-35 30-35 18 0 29 13 29 33-8-6-17-11-28-12-9 9-18 13-31 14z" fill="#171821"/><path d="M18 128c3-28 21-43 46-43s43 15 46 43" fill="#171821"/><path d="M32 29l14 12 7-15 12 14 11-16 11 14 13-8" fill="none" stroke="#fff" stroke-opacity=".82" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="64" r="57" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/><text x="64" y="120" text-anchor="middle" font-size="16" font-family="sans-serif" fill="#fff">${preset.icon}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function initials(user) {
  const label = String(user?.name || user?.username || user?.email || '?').trim();
  const words = label.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0]?.slice(0, 2) || '?').toUpperCase();
}

function initialsColor(user) {
  const value = String(user?.email || user?.name || user?.username || '?');
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = (hash * 31 + value.charCodeAt(index)) | 0;
  return `hsl(${Math.abs(hash) % 360} 62% 38%)`;
}

export default function UserAvatar({ user, size = 40, className = '', id }) {
  const avatar = user?.avatar_url || user?.avatar || '';
  const src = avatarPresetSource(avatar);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const dimension = typeof size === 'number' ? `${size}px` : size;
  return (
    <span
      className={`user-avatar ${className}`.trim()}
      id={id}
      style={{ width: dimension, height: dimension, backgroundColor: initialsColor(user), fontSize: typeof size === 'number' ? `${size * 0.36}px` : '1rem' }}
      role="img"
      aria-label={user?.name || user?.email || 'User avatar'}
    >
      {src && !failed
        ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : initials(user)}
    </span>
  );
}
