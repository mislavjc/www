/**
 * The open and close flight of the 3D reader as WAAPI keyframes: a DOM card
 * (cover face plus spine face, CSS 3D) that runs on the compositor while
 * three.js mounts and uploads underneath. Storyboard S1, the curve the 2D
 * reader plays too: lift, pull up and out while the spine turns, then an
 * ease-out flight to the landed rect.
 */

export type Box = { left: number; top: number; width: number; height: number };

export const EASE_OUT = 'cubic-bezier(0.215, 0.61, 0.355, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.645, 0.045, 0.355, 1)';

/** Lift, pull, turn, land. */
const TIMES = [0, 0.12, 0.48, 0.74, 1];
/** The lift starts steep, so the frame after the click has already moved. */
const EASE_LIFT = 'cubic-bezier(0.1, 0.9, 0.2, 1)';
const EASES = [EASE_LIFT, EASE_IN_OUT, EASE_OUT, EASE_OUT, 'linear'];

/** ?slowmo=4 plays the fly-off four times slower, for judging the curves. */
export const slowmo = () => {
  if (typeof window === 'undefined') return 1;
  const value = Number(
    new URLSearchParams(window.location.search).get('slowmo'),
  );
  return value > 0 ? value : 1;
};

/** CSS perspective distance that matches the reader camera (fov 30°). */
export const perspective = (H: number) =>
  H / 2 / Math.tan((15 * Math.PI) / 180);

/**
 * Keyframes for the card (which sits on the landed rect), its spine face and
 * the white veil. The first frame covers the clicked rect exactly, perspective
 * included, so the flight starts on the pixels that were clicked.
 */
export const s1Frames = ({
  from,
  land,
  spine,
  thick,
  W,
  H,
  chained,
}: {
  from: Box | undefined;
  land: Box;
  spine: boolean;
  thick: number;
  W: number;
  H: number;
  chained: boolean;
}) => {
  const P = perspective(H);
  const k = land.height / 610;
  const lx = land.left + land.width / 2;
  const ly = land.top + land.height / 2;
  const rect = from ?? {
    left: lx - land.width * 0.2,
    top: ly - land.height * 0.2,
    width: land.width * 0.4,
    height: land.height * 0.4,
  };
  const edge = spine && Boolean(from);
  const rh = rect.height / land.height;
  /** Turned 90°, the spine sits half the card's width in front of it. */
  const s0 = edge ? rh / (1 + (land.width * rh) / (2 * P)) : rh;
  const z0 = edge ? (land.width / 2) * s0 : 0;
  const unproject = (screen: number, centre: number) =>
    centre + ((screen - centre) * (P - z0)) / P;
  const dx = unproject(rect.left + rect.width / 2, W / 2) - lx;
  const dy = unproject(rect.top + rect.height / 2, H / 2) - ly;
  const sx0 = edge ? s0 : rect.width / land.width;
  const sPull = s0 + (1 - s0) * 0.28;
  const sTurn = sPull + (1 - sPull) * 0.75;
  const yPull = dy - 194 * k;
  const x = [dx, dx, dx, dx * 0.25, 0];
  const y = [dy, dy - 24 * k, yPull, yPull * 0.25, 0];
  const z = [0, 0, land.height * 0.18, land.height * 0.06, 0];
  const sx = [sx0, sx0, sPull, sTurn, 1];
  const sy = [s0, s0, sPull, sTurn, 1];
  const turn = edge ? [90, 90, 72, 28, 0] : [0, 0, -14, -6, 0];
  const dz0 = edge ? Math.max(0.2, rect.width / (thick * s0)) : 1;
  const dz = [dz0, dz0, 1, 1, 1];
  const veil = chained
    ? [0.985, 0.985, 0.985, 0.985, 0.985]
    : [0, 0, 0.6, 0.937, 0.985];
  return {
    card: TIMES.map((offset, i) => ({
      offset,
      easing: EASES[i],
      transform:
        'translate3d(' +
        x[i] +
        'px, ' +
        y[i] +
        'px, ' +
        z[i] +
        'px) rotateY(' +
        turn[i] +
        'deg) scale(' +
        sx[i] +
        ', ' +
        sy[i] +
        ')',
    })),
    spine: TIMES.map((offset, i) => ({
      offset,
      easing: EASES[i],
      transform: 'rotateY(-90deg) scaleX(' + dz[i] + ')',
    })),
    veil: TIMES.map((offset, i) => ({
      offset,
      easing: EASES[i],
      opacity: veil[i],
    })),
  };
};
