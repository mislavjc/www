/**
 * Where reader state lives: the open page is in the URL (?p=, the left page
 * of the spread, 1-based) so reloads and shared links reopen it; the sound
 * switch is a preference, in localStorage. Read without a link opens at the cover.
 */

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

/** The leaf a shared link (?p=) opens at; without one the reader lands on the cover. */
export const urlLeaf = () => {
  const page = Number(new URLSearchParams(window.location.search).get('p'));
  return page > 0 ? page - 1 : undefined;
};

/** Keep the leaf on screen in the URL; 0 is the closed cover and clears it. */
export const saveLeaf = (leaf: number) =>
  setParam('p', leaf > 0 ? String(leaf + 1) : null);

export const soundOn = () => store()?.getItem(SOUND) === 'on';
export const saveSound = (on: boolean) =>
  store()?.setItem(SOUND, on ? 'on' : 'off');

/** The reader has closed: the page underneath keeps its own URL. */
export const clearPage = () => setParam('p', null);
