/**
 * Product photos: the supplier's gallery plus the owner's choices.
 * prefs = { hidden: [url, ...], main: url | null }. The supplier list is never modified, so a re-import
 * cannot undo the owner's choices: hidden photos stay hidden, and a photo that disappears is simply ignored.
 */
export const MAX_TIKTOK_IMAGES = 9;

export function effectiveImages(all, prefs) {
  const list = Array.isArray(all) ? all.filter((u) => typeof u === 'string' && u) : [];
  const hidden = new Set(prefs?.hidden || []);
  const visible = [...new Set(list)].filter((u) => !hidden.has(u));
  const main = prefs?.main;
  return main && visible.includes(main) ? [main, ...visible.filter((u) => u !== main)] : visible;
}

/** Cleans prefs for storage: only URLs that are in the supplier list, no duplicates, main never hidden. */
export function normalizePrefs(all, prefs) {
  const known = new Set(all || []);
  const hidden = [...new Set((prefs?.hidden || []).filter((u) => known.has(u)))];
  const main = prefs?.main && known.has(prefs.main) && !hidden.includes(prefs.main) ? prefs.main : null;
  return { hidden, main };
}
