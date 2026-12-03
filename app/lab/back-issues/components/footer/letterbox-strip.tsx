'use client';

import { useState } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { issueCount, runs } from '../../lib/data';
import { span, type Entry } from '../hero/util';
import { DARK, DARK_INK, DARK_LABEL, SPRING } from '../hero/v5';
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
  return (
    <footer className="mt-32">
      <div style={{ background: DARK, color: DARK_INK }}>
        <div
          className="bi-mono flex h-10 items-center justify-between gap-6 px-6 md:px-12"
          style={{ color: DARK_LABEL }}
        >
          <span>
            One cover a year, {span.from}–{span.to}
          </span>
          <span
            className="tabular-nums"
            style={{ color: hover ? DARK_INK : undefined }}
          >
            {hover
              ? hover.run.name + ' · ' + hover.issue.label
              : picks.length + ' years'}
          </span>
        </div>
        <div className="group/strip overflow-hidden py-3 motion-reduce:overflow-x-auto motion-reduce:[scrollbar-width:none]">
          <div
            className="flex w-max gap-1 [animation:bi-marquee_140s_linear_infinite] group-hover/strip:[animation-play-state:paused] motion-reduce:[animation:none]"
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
                    className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:!transition-none"
                    style={{
                      ...atlasStyle(entry.run, entry.index, H, W, 0),
                      width: W,
                      height: H,
                      transform: on ? 'translateY(-6px)' : undefined,
                      filter: hover && !on ? 'brightness(.6)' : undefined,
                      transition:
                        'transform 320ms ' + SPRING + ', filter 240ms',
                    }}
                    onPointerEnter={() => setHover(entry)}
                    onFocus={() => setHover(entry)}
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
          <style>
            {
              '@keyframes bi-marquee{from{transform:translate3d(0,0,0)}to{transform:translate3d(-50%,0,0)}}'
            }
          </style>
        </div>
        <div className="h-10" />
      </div>
      <div className="bi-mono flex flex-wrap justify-between gap-4 px-6 py-8 md:px-12">
        <span>
          Back Issues · {runs.length} runs ·{' '}
          {issueCount.toLocaleString('en-US')} issues
        </span>
        <a
          className="bi-link text-neutral-600"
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
