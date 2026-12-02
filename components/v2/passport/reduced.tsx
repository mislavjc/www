'use client';

import { useState } from 'react';

import {
  clamp,
  Cover,
  Hud,
  handleKeys,
  PageArt,
  SPREAD_LABELS,
  SPREADS,
} from './shared';

// Reduced motion (WWW-3): no 3D, no travel, no tilt. Open, close and paging are
// short opacity crossfades and the foil glint holds still.
export const Reduced = ({ scale }: { scale: number }) => {
  const [i, setI] = useState(-1);
  const [x0, setX0] = useState(0);
  const go = (n: number) => setI(clamp(n, -1, SPREADS.length - 1));
  return (
    <div
      className="pp-stage pp-stage-r"
      tabIndex={0}
      role="group"
      aria-roledescription="passport"
      aria-label="Passport. Use the arrow keys to turn pages, Escape to close."
      onKeyDown={(e) =>
        handleKeys(e, {
          next: () => go(i + 1),
          prev: () => go(i - 1),
          close: () => go(-1),
        })
      }
      onPointerDown={(e) => setX0(e.clientX)}
      onPointerUp={(e) => {
        const dx = e.clientX - x0;
        const r = e.currentTarget.getBoundingClientRect();
        go(
          Math.abs(dx) > 30
            ? i + (dx < 0 ? 1 : -1)
            : i + (e.clientX < r.left + r.width / 2 ? -1 : 1),
        );
      }}
    >
      <div className="pp-scaler" style={{ transform: 'scale(' + scale + ')' }}>
        <div className="pp-reduced">
          <div className={'pp-r-layer pp-r-cover' + (i < 0 ? ' pp-on' : '')}>
            <Cover still />
          </div>
          {SPREADS.map(([l, r], k) => (
            <div key={k} className={'pp-r-layer' + (i === k ? ' pp-on' : '')}>
              <div className="pp-slot pp-left">
                <PageArt id={l} />
              </div>
              <div className="pp-slot pp-right">
                <PageArt id={r} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <Hud
        label={i < 0 ? 'Closed. Tap or press →' : SPREAD_LABELS[i]!}
        count={String(i + 1).padStart(2, '0') + ' / 05'}
      />
    </div>
  );
};
