/**
 * The issue page's DOM cover and the 3D reader share one hand-off: the cover
 * stays on screen, exactly over the landing rect, until the WebGL magazine has
 * drawn beneath it with its textures; then the cover fades off. Closing plays
 * it backwards: the cover fades back over the closed magazine, and the page
 * leaves with the cover's view transition.
 */
export type Flight = {
  face?: HTMLElement | null;
  /** The issue page's background, which turns to the reading table. */
  veilEl?: HTMLElement | null;
  fade?: Animation;
  /** The cover is on the landing rect, so the scene may hand over. */
  landed: boolean;
  /** The scene is mounted and owns Escape and close from here on. */
  scene: boolean;
  handing: boolean;
  onLand?: () => void;
  /** The cover is back on top and the reader may close. */
  done: () => void;
};

const EASE_OUT = 'cubic-bezier(0.215, 0.61, 0.355, 1)';

export const createFlight = (landed = true): Flight => ({
  landed,
  scene: false,
  handing: false,
  done: () => {},
});

export const bindFlight = (
  flight: Flight,
  parts: Pick<Flight, 'face' | 'veilEl' | 'done'>,
) => {
  Object.assign(flight, parts);
};

/** The veil's colour: the page's white, or the reading table once landed. */
export const tint = (flight: Flight, color: string) => {
  if (flight.veilEl) flight.veilEl.style.backgroundColor = color;
};

/** The cover's morph has landed: a scene mounted under it may hand over now. */
export const landFlight = (flight: Flight) => {
  if (flight.landed) return;
  flight.landed = true;
  flight.onLand?.();
};

/** The scene has mounted: it takes over landing, Escape and close. */
export const attachScene = (flight: Flight, onLand: () => void) => {
  flight.scene = true;
  flight.onLand = onLand;
  if (flight.landed) onLand();
  return () => {
    flight.scene = false;
    flight.onLand = undefined;
  };
};

export const handOver = (flight: Flight) => {
  flight.handing = true;
};

/** Fade the cover off the WebGL magazine drawn exactly beneath it. */
export const fadeFace = (flight: Flight, onDone: () => void) => {
  const face = flight.face;
  if (!face) return;
  const fade = face.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 150,
    easing: EASE_OUT,
    fill: 'forwards',
  });
  flight.fade = fade;
  fade.onfinish = () => {
    if (fade.playbackRate > 0) onDone();
  };
};

/** The way back: the cover fades in over the closed magazine, then closes. */
export const fadeBack = (flight: Flight, covered: () => void) => {
  const finish = () => {
    covered();
    flight.done();
  };
  const fade = flight.fade;
  if (!fade) {
    finish();
    return;
  }
  fade.updatePlaybackRate(-1.5);
  fade.play();
  fade.finished.then(finish, () => {});
};
