// Marks a browser that has been signed in to /sunum-yonetim, so the links the
// admin opens there are not counted as readers.
const KEY = 'tis-deck-owner';

export function markOwnBrowser() {
  try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ }
}

export function isOwnBrowser() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
