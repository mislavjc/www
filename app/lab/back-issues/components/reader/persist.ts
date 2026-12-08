/**
 * Where reader state lives: the open page is in the URL (?p=, the left page
 * of the spread, 1-based) so reloads and shared links reopen it; the last
 * page read per issue and the sound switch are preferences, in localStorage.
 */
const LAST = 'bi-last:';

/** Replace one search param in place, without a navigation. */
const setParam = (key: string, value: string | null) => {
  const url = new URL(window.location.href);
  if (url.searchParams.get(key) === value) return;
  if (value === null) url.searchParams.delete(key);
  else url.searchParams.set(key, value);
  window.history.replaceState(window.history.state, '', url);
};
const SOUND = 'bi-sound';

const store = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** The leaf to reopen at: the URL's page, else where this issue was left. */
export const savedLeaf = (id: string) => {
  const page = Number(new URLSearchParams(window.location.search).get('p'));
  if (page > 0) return page - 1;
  return Number(store()?.getItem(LAST + id) ?? 0);
};

/** Record the leaf on screen; 0 is the closed cover and clears both. */
export const saveLeaf = (id: string, leaf: number) => {
  setParam('p', leaf > 0 ? String(leaf + 1) : null);
  if (leaf > 0) store()?.setItem(LAST + id, String(leaf));
  else store()?.removeItem(LAST + id);
};

export const soundOn = () => store()?.getItem(SOUND) !== 'off';
export const saveSound = (on: boolean) =>
  store()?.setItem(SOUND, on ? 'on' : 'off');

/** The reader has closed: the page underneath keeps its own URL. */
export const clearPage = () => setParam('p', null);
