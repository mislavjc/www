'use client';

import { useRef, useState } from 'react';

import { ATLAS, coverUrl, getRun } from '../../lib/data';
import { Letters } from '../letters';
import { useOpenIssue } from '../reader/context';

import { hiAtlasStyle, useBox } from './util';

const EASE = '650ms cubic-bezier(0.2, 0.8, 0.1, 1)';

export const SpinesHero = () => {
  const run = getRun('arts-architecture')!;
  const open = useOpenIssue();
  const strip = useRef<HTMLDivElement>(null);
  const box = useBox(strip, { width: 1440, height: 560 });
  const { height } = box;
  const width = Math.max(box.width, run.issues.length * 5);
  const [active, setActive] = useState<number | null>(null);
  const n = run.issues.length;

  const coverW = Math.min(width * 0.62, (height * ATLAS.cellW) / ATLAS.cellH);
  const weight = (i: number) =>
    active === null ? 1 : 1 + 2.4 * Math.exp(-((i - active) ** 2) / 8);
  const rest = active === null ? width : width - coverW;
  let sum = 0;
  for (let i = 0; i < n; i++) if (i !== active) sum += weight(i);
  const widthOf = (i: number) =>
    i === active ? coverW : (weight(i) * rest) / sum;

  const pick = (clientX: number) => {
    const rect = strip.current!.getBoundingClientRect();
    const x = clientX - rect.left + strip.current!.scrollLeft;
    const i = Math.floor((x / width) * n);
    setActive(Math.max(0, Math.min(n - 1, i)));
  };

  const current = active === null ? null : run.issues[active];

  return (
    <section className="pt-16 md:pt-24">
      <div className="flex items-end justify-between gap-8 px-6 md:px-12">
        <h1 className="bi-display text-[clamp(64px,12vw,200px)]">
          <Letters text="Every issue," />
          <br />
          <Letters text="in order." delay={260} />
        </h1>
        <dl className="bi-mono hidden grid-cols-[auto_auto] gap-x-4 gap-y-1 md:grid">
          <dt className="text-neutral-500">Run</dt>
          <dd>{run.name}</dd>
          <dt className="text-neutral-500">Place</dt>
          <dd>{run.place}</dd>
          <dt className="text-neutral-500">Issues</dt>
          <dd>{n}</dd>
          <dt className="text-neutral-500">Years</dt>
          <dd>
            {run.from}–{run.to}
          </dd>
        </dl>
      </div>
      <div
        ref={strip}
        className="mt-12 flex h-[62vh] min-h-[320px] w-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] md:mt-16"
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') pick(event.clientX);
        }}
        onPointerLeave={() => setActive(null)}
      >
        {run.issues.map((issue, index) => {
          const w = widthOf(index);
          const on = index === active;
          return (
            <button
              key={issue.id}
              type="button"
              aria-label={run.name + ', ' + issue.label}
              className="relative h-full min-w-0 outline-none motion-reduce:!transition-none"
              style={{
                ...hiAtlasStyle(
                  height > 300 ? 4 : 2,
                  run,
                  index,
                  height,
                  w,
                  on ? 0 : 0.35,
                ),
                flex: '0 0 ' + w + 'px',
                transition:
                  'flex-basis ' + EASE + ', background-position ' + EASE,
              }}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              onClick={(event) =>
                open({
                  run,
                  issue,
                  from: event.currentTarget.getBoundingClientRect(),
                  source: on ? 'cover' : 'spine',
                })
              }
            >
              {on ? (
                // oxlint-disable-next-line nextjs/no-img-element
                <img
                  src={coverUrl(issue.id, 600)}
                  alt=""
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover object-left"
                />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="bi-mono mt-4 flex items-baseline justify-between px-6 md:px-12">
        <span>{run.from}</span>
        <span className={current ? '' : 'text-neutral-500'}>
          {current
            ? current.label + ' · No. ' + (active! + 1) + ' of ' + n
            : box.width > 640
              ? 'Hover the run · click an issue to open it'
              : 'Swipe the run · tap an issue'}
        </span>
        <span>{run.to}</span>
      </div>
    </section>
  );
};
