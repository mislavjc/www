'use client';

import { useRef, useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { issueCount, runs } from '../../lib/data';
import { type Entry, markInput, span, usePauseOffscreen } from '../hero/util';
import { DARK, DARK_INK, DARK_LABEL, ENTER } from '../hero/v5';
import { useOpenIssue } from '../reader/context';

const H = 96;
const W = Math.round((H * 64) / 88);

const picks: Entry[] = [];
for (let y = span.from; y <= span.to; y++) {
  const options = runs.filter((run) => run.issues.some((i) => i.y === y));
  if (!options.length) continue;
  const run = options[(y * 7) % options.length];
  const list = run.issues
    .map((issue, index) => ({ issue, index }))
    .filter(({ issue }) => issue.y === y);
  picks.push({ run, ...list[(y * 5) % list.length] });
}

export const LetterboxStripFooter = () => {
  const open = useOpenIssue();
  const [hover, setHover] = useState<Entry | null>(null);
  const footer = useRef<HTMLElement>(null);
  usePauseOffscreen(footer);
  return (
    <footer ref={footer} className="mt-32">
      <div style={{ background: DARK, color: DARK_INK }}>
        <div
          className="bi-label flex h-10 items-center justify-between gap-6 px-6 md:px-12"
          style={{ color: DARK_LABEL }}
        >
          <span>
            One cover a year, {span.from}–{span.to}
          </span>
          <span
            className="tabular-nums"
            style={{ color: hover ? DARK_INK : undefined }}
          >
            {hover ? hover.run.name + ' · ' + hover.issue.label : null}
          </span>
        </div>
        <div className="bi-marquee-host overflow-hidden pt-3 pb-12 motion-reduce:overflow-x-auto motion-reduce:[scrollbar-width:none]">
          <div
            className="bi-marquee flex w-max gap-1"
            onPointerMove={(event) => markInput(event.currentTarget, false)}
            onPointerLeave={() => setHover(null)}
          >
            {[0, 1].map((copy) =>
              picks.map((entry) => {
                const on = hover === entry;
                return (
                  <button
                    key={copy + entry.issue.id}
                    type="button"
                    tabIndex={copy ? -1 : 0}
                    aria-hidden={copy ? true : undefined}
                    aria-label={entry.run.name + ', ' + entry.issue.label}
                    className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-(--bi-paper) motion-reduce:!transition-none"
                    style={{
                      ...atlasStyle(entry.run, entry.index, H, W, 0),
                      width: W,
                      height: H,
                      transform: on ? 'translateY(-6px)' : undefined,
                      opacity: hover && !on ? 0.6 : 1,
                      transition:
                        'transform 150ms ' + ENTER + ', opacity 150ms ease-out',
                    }}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setHover(entry);
                    }}
                    onFocus={(event) => {
                      markInput(
                        event.currentTarget.parentElement,
                        event.currentTarget.matches(':focus-visible'),
                      );
                      setHover(entry);
                    }}
                    onBlur={() => setHover(null)}
                    onClick={(event) =>
                      open({
                        run: entry.run,
                        issue: entry.issue,
                        from: event.currentTarget.getBoundingClientRect(),
                        source: 'cover',
                      })
                    }
                  />
                );
              }),
            )}
          </div>
        </div>
      </div>
      <div className="bi-label flex flex-wrap justify-between gap-4 px-6 py-8 md:px-12">
        <span>
          Back Issues · {runs.length} runs ·{' '}
          {issueCount.toLocaleString('en-US')} issues
        </span>
        <a
          className="bi-link text-(--bi-muted)"
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
        >
          Scans: archive.org/details/magazine_rack ↗
        </a>
      </div>
    </footer>
  );
};
