/**
 * A quiet paper rustle: four short pre-rendered takes
 * (scripts/back-issues/build-rustles.ts) played through plain audio elements,
 * so the page never opens an AudioContext on the main thread.
 */
const TAKES = [0, 1, 2, 3].map(
  (i) => '/lab/back-issues/sound/rustle-' + i + '.mp3',
);
/** The takes are normalised; this brings them back to the original level. */
const LEVEL = 0.027;

let enabled = false;
let pool: HTMLAudioElement[] = [];

export const setSound = (on: boolean) => {
  enabled = on;
};

const load = () => {
  if (pool.length) return;
  pool = TAKES.map((src) => {
    const audio = new Audio(src);
    audio.preload = 'auto';
    return audio;
  });
};

/** Fetch and decode the takes in idle time once a flight has started. */
export const prepareSound = () => {
  if (pool.length || typeof window === 'undefined') return;
  const idle =
    window.requestIdleCallback ?? ((fn) => window.setTimeout(fn, 200));
  idle(load, { timeout: 2000 });
};

/**
 * Plays once the turn's first frame is out: Safari can spend a long task in
 * play() on a take it has not played yet, and that frame belongs to the page.
 */
export const paperSound = (strength = 1) => {
  if (!enabled || typeof window === 'undefined') return;
  load();
  const audio = pool[Math.floor(Math.random() * pool.length)];
  requestAnimationFrame(() =>
    setTimeout(() => {
      audio.volume = Math.min(1, LEVEL * strength);
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    }, 0),
  );
};
