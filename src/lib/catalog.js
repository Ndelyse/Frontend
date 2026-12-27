export const MIN_CATALOG_YEAR = 2010;

export function isModernCatalogItem(item) {
  if (!item) return false;
  const date = String(item.release_date || item.first_air_date || '');
  const year = Number.parseInt(date.slice(0, 4), 10) || Number.parseInt(String(item.year || ''), 10);
  const poster = String(item.poster_url || item.poster_path || '').trim();
  return (item.source === 'local' || year >= MIN_CATALOG_YEAR) && !!poster && !/via\.placeholder\.com/i.test(poster);
}

export function isPosterResolutionSufficient(image) {
  return image.naturalWidth >= 342 && image.naturalHeight >= 513;
}
