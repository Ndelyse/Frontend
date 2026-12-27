const STORAGE_KEY = 'cinenova_playback_preferences';

export const DEFAULT_PLAYBACK_PREFERENCES = Object.freeze({
  autoplayNextEpisode: false,
  defaultVideoQuality: 'auto',
});

const QUALITY_OPTIONS = new Set(['auto', '1080p', '720p', '480p']);

export function loadPlaybackPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      autoplayNextEpisode: typeof stored.autoplayNextEpisode === 'boolean'
        ? stored.autoplayNextEpisode
        : DEFAULT_PLAYBACK_PREFERENCES.autoplayNextEpisode,
      defaultVideoQuality: QUALITY_OPTIONS.has(stored.defaultVideoQuality)
        ? stored.defaultVideoQuality
        : DEFAULT_PLAYBACK_PREFERENCES.defaultVideoQuality,
    };
  } catch {
    return { ...DEFAULT_PLAYBACK_PREFERENCES };
  }
}

export function savePlaybackPreferences(preferences) {
  const normalized = {
    autoplayNextEpisode: Boolean(preferences.autoplayNextEpisode),
    defaultVideoQuality: QUALITY_OPTIONS.has(preferences.defaultVideoQuality)
      ? preferences.defaultVideoQuality
      : DEFAULT_PLAYBACK_PREFERENCES.defaultVideoQuality,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}