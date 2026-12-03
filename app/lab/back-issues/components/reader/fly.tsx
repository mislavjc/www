'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { atlasCell } from '../../lib/atlas';
import { atlasUrl } from '../../lib/atlas-files';
import { coverUrl } from '../../lib/data';

import { choreographies, EXIT_SPEED } from './choreography';
import type { OpenRequest } from './context';
import { EASE_OUT, perspective, s1Frames, slowmo } from './flight';
import { prepareSound } from './sound';
import type { Source } from './source';
import { readerLayout } from './stage';

/**
 * The running DOM flight, shared with the 3D scene. The card starts in the
 * click's own task, before the scene's chunk has even loaded; the scene picks
 * the animations up once it mounts, for the hand-over and the way back.
 */
export type Flight = {
  card?: Animation;
  spine?: Animation;
  veil?: Animation;
  fade?: Animation;
  face?: HTMLDivElement | null;
  veilEl?: HTMLDivElement | null;
  /** The forward flight finished on the landing rect. */
  landed: boolean;
  /** The scene is mounted and owns Escape and close from here on. */
  scene: boolean;
  handing: boolean;
  onLand?: () => void;
  /** The reversed flight is back on the clicked element. */
  done: () => void;
};

export const createFlight = (): Flight => ({
  landed: false,
  scene: false,
  handing: false,
  done: () => {},
});

/** Plays the flight backwards from wherever it is, at the exit speed. */
export const reverse = (flight: Flight) => {
  for (const animation of [flight.card, flight.spine, flight.veil]) {
    if (!animation) continue;
    animation.updatePlaybackRate(-EXIT_SPEED);
    animation.play();
  }
};

export const setDone = (flight: Flight, done: () => void) => {
  flight.done = done;
};

/** The veil's colour: white in flight, the reading table once landed. */
export const tint = (flight: Flight, color: string) => {
  if (flight.veilEl) flight.veilEl.style.backgroundColor = color;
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

/** Fade the landed card off the WebGL magazine drawn exactly beneath it. */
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

/**
 * The way back: fade the card in over the WebGL cover, then fly to wherever
 * the clicked element is now. Mid-flight it simply reverses from where it is.
 */
export const flyHome = (
  flight: Flight,
  framesNow: () => ReturnType<typeof s1Frames>,
) => {
  const { card, spine, veil, fade } = flight;
  if (!card || !spine || !veil) {
    flight.done();
    return;
  }
  const fly = () => {
    const frames = framesNow();
    if (card.playState !== 'running') {
      (card.effect as KeyframeEffect).setKeyframes(frames.card);
      (spine.effect as KeyframeEffect).setKeyframes(frames.spine);
    }
    (veil.effect as KeyframeEffect).setKeyframes(frames.veil);
    reverse(flight);
  };
  if (fade) {
    fade.updatePlaybackRate(-1.5);
    fade.play();
    fade.finished.then(fly, () => {});
    return;
  }
  fly();
};

export const FlightCard = ({
  request,
  source,
  flight,
}: {
  request: OpenRequest;
  source: Source;
  flight: Flight;
}) => {
  const { run, issue } = request;
  const [init] = useState(() => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const layout = readerLayout(W, H, issue, run.name, true);
    return {
      W,
      H,
      thick: layout.thick,
      land: {
        left: layout.cx - layout.w / 2,
        top: layout.cy - layout.h / 2,
        width: layout.w,
        height: layout.h,
      },
      thumb: source.image(),
      duration: choreographies.d.duration * slowmo() * 1000,
    };
  });
  const { W, H, thick, land, thumb, duration } = init;
  const cardRef = useRef<HTMLDivElement>(null);
  const spineRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const hiRef = useRef<HTMLImageElement>(null);
  const faceCellRef = useRef<HTMLDivElement>(null);
  const spineCellRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    const spine = spineRef.current;
    const veil = veilRef.current;
    if (!card || !spine || !veil) return;
    const frames = s1Frames({
      from: source.rect(),
      land,
      spine: request.source === 'spine',
      thick,
      W,
      H,
      chained: Boolean(request.chained),
    });
    const timing = { duration, fill: 'both' as const };
    const flown = card.animate(frames.card, timing);
    flight.card = flown;
    flight.spine = spine.animate(frames.spine, timing);
    flight.veil = veil.animate(frames.veil, timing);
    prepareSound();
    flight.face = faceRef.current;
    flight.veilEl = veil;
    source.hide(true);
    flown.onfinish = () => {
      if (flown.playbackRate < 0) {
        flight.done();
        return;
      }
      flight.landed = true;
      flight.onLand?.();
    };
    /** Until the scene has mounted, Escape turns the flight around here. */
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !flight.scene) reverse(flight);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      for (const animation of [flight.card, flight.spine, flight.veil])
        animation?.cancel();
    };
    // The flight starts once, from the rect that was clicked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const index = run.issues.indexOf(issue);
  const { backgroundImage, ...cell } =
    index < 0 ? { backgroundColor: issue.c } : atlasCell(run, index);

  /**
   * Nothing on the card may need a decode before its first frame: a raster
   * that waits on one holds every frame back. The card starts on the clicked
   * thumbnail and flat colour; the atlas cell and the 600px cover join it
   * only once decoded off the main thread, fading in over the flight.
   */
  useLayoutEffect(() => {
    const job = { live: true };
    const show = (element: HTMLElement | null, duration: number) => {
      if (job.live && element)
        element.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration,
          easing: EASE_OUT,
          fill: 'forwards',
        });
    };
    const hi = hiRef.current;
    hi?.decode().then(
      () => show(hi, 200),
      () => {},
    );
    if (backgroundImage) {
      const atlas = new Image();
      atlas.src = atlasUrl(run.slug, 2);
      atlas.decode().then(
        () => {
          for (const layer of [faceCellRef.current, spineCellRef.current]) {
            if (!layer) continue;
            layer.style.backgroundImage = String(backgroundImage);
            show(layer, 120);
          }
        },
        () => {},
      );
    }
    return () => {
      job.live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div
        data-reader-overlay
        className="pointer-events-none fixed inset-0 z-[120]"
      >
        <div
          ref={veilRef}
          className="absolute inset-0"
          style={{
            opacity: request.chained ? 0.985 : 0,
            backgroundColor: '#fff',
            transition: 'background-color 300ms cubic-bezier(0.32, 0.72, 0, 1)',
          }}
        />
      </div>
      <div
        data-reader-overlay
        data-reader-flight
        className="pointer-events-none fixed inset-0 z-[122]"
        style={{ perspective: perspective(H) }}
      >
        <div
          ref={cardRef}
          data-card
          className="absolute will-change-transform"
          style={{
            left: land.left,
            top: land.top,
            width: land.width,
            height: land.height,
            transformStyle: 'preserve-3d',
          }}
        >
          <div
            ref={faceRef}
            className="absolute inset-0"
            style={{
              backgroundColor: cell.backgroundColor,
              backfaceVisibility: 'hidden',
              boxShadow: '0 10px 30px -8px rgba(0,0,0,0.22)',
            }}
          >
            <div
              ref={faceCellRef}
              className="absolute inset-0"
              style={{ ...cell, opacity: 0 }}
            />
            {thumb ? (
              // oxlint-disable-next-line nextjs/no-img-element
              <img
                src={thumb}
                alt=""
                draggable={false}
                className="absolute inset-0 h-full w-full"
              />
            ) : null}
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              ref={hiRef}
              src={coverUrl(issue.id, 600)}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full"
              style={{ opacity: 0 }}
            />
          </div>
          <div
            ref={spineRef}
            className="absolute top-0 h-full overflow-hidden"
            style={{
              left: -thick,
              width: thick,
              transformOrigin: 'right center',
              transform: 'rotateY(-90deg)',
              backfaceVisibility: 'hidden',
              backgroundColor: issue.s,
            }}
          >
            <div
              ref={spineCellRef}
              className="absolute top-0 h-full"
              style={{
                ...cell,
                opacity: 0,
                width: thick / 0.045,
                left: (-0.33 * thick) / 0.045,
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
};
