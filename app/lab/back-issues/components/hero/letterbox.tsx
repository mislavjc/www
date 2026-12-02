'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

import { coverUrl, runs } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { type Entry, scrollRoot, span, useBox } from './util';

const SPEED = 2.4;

const picks: Entry[] = [];
for (let y = span.from; y <= span.to; y++) {
  const options = runs
    .map((run) => ({
      run,
      list: run.issues
        .map((issue, index) => ({ issue, index }))
        .filter(({ issue }) => issue.y === y),
    }))
    .filter((option) => option.list.length > 0);
  if (!options.length) continue;
  const { run, list } = options[y % options.length];
  picks.push({ run, ...list[Math.floor(list.length / 2)] });
}

export const LetterboxHero = () => {
  const open = useOpenIssue();
  const reduced = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const { width: trackW } = useBox(track, { width: 30000, height: 0 });
  const { width: viewW, height: viewH } = useBox(viewport, {
    width: 1440,
    height: 520,
  });
  const cardH = Math.max(200, Math.min(viewH - 34, (viewW * 0.74) / 0.8));
  const cardW = cardH * 0.8;
  const travel = Math.max(0, trackW - viewW);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = section.current;
    const root = scrollRoot(el);
    if (!el || !root || !track.current) return;
    const loop = { frame: 0, x: 0 };
    const progress = () => {
      const rect = el.getBoundingClientRect();
      const max = rect.height - root.clientHeight;
      return max > 0 ? Math.max(0, Math.min(1, -rect.top / max)) : 0;
    };
    const tick = () => {
      const p = progress();
      const goal = -p * travel;
      loop.x = reduced ? goal : loop.x + (goal - loop.x) * 0.1;
      if (Math.abs(goal - loop.x) < 0.3) loop.x = goal;
      track.current!.style.transform = 'translate3d(' + loop.x + 'px,0,0)';
      setIndex(Math.round(p * (picks.length - 1)));
      loop.frame = loop.x === goal ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!loop.frame) loop.frame = requestAnimationFrame(tick);
    };
    tick();
    root.addEventListener('scroll', kick, { passive: true });
    return () => {
      cancelAnimationFrame(loop.frame);
      root.removeEventListener('scroll', kick);
    };
  }, [travel, reduced]);

  const go = (to: number) => {
    const el = section.current;
    const root = scrollRoot(el);
    if (!el || !root) return;
    const i = Math.max(0, Math.min(picks.length - 1, to));
    const top =
      el.getBoundingClientRect().top -
      root.getBoundingClientRect().top +
      root.scrollTop;
    const max = el.offsetHeight - root.clientHeight;
    root.scrollTo({
      top: top + (i / (picks.length - 1)) * max,
      behavior: reduced ? 'auto' : 'smooth',
    });
  };

  const current = picks[index];

  return (
    <section
      ref={section}
      className="relative"
      style={{ height: 'calc(100vh + ' + travel / SPEED + 'px)' }}
    >
      <div className="sticky top-0 flex h-screen flex-col overflow-hidden pt-8 pb-6 md:pt-12 md:pb-8">
        <div className="flex items-end justify-between gap-8 px-6 md:px-12">
          <h1 className="bi-display text-[clamp(44px,8vw,132px)]">
            Seventy-six years,
            <br />
            one cover each.
          </h1>
          <dl className="bi-mono hidden shrink-0 grid-cols-[auto_auto] gap-x-4 gap-y-1 md:grid">
            <dt className="text-neutral-500">Years</dt>
            <dd>
              {span.from}–{span.to}
            </dd>
            <dt className="text-neutral-500">Runs</dt>
            <dd>{runs.length}</dd>
            <dt className="text-neutral-500">Now</dt>
            <dd>
              {current.issue.label}, {current.run.name}
            </dd>
          </dl>
        </div>
        <div ref={viewport} className="mt-8 min-h-0 flex-1 md:mt-12">
          <div
            ref={track}
            className="flex w-max gap-4 px-6 will-change-transform md:gap-5 md:px-12"
          >
            {picks.map(({ run, issue }, i) => (
              <figure
                key={issue.id}
                className="shrink-0"
                style={{ width: cardW }}
              >
                <button
                  type="button"
                  aria-label={run.name + ', ' + issue.label}
                  className="group flex items-center justify-center rounded-[14px] bg-[#F3F3F3]"
                  style={{ width: cardW, height: cardH }}
                  onClick={(event) =>
                    open({
                      run,
                      issue,
                      from: (
                        event.currentTarget.firstElementChild ??
                        event.currentTarget
                      ).getBoundingClientRect(),
                      source: 'cover',
                    })
                  }
                >
                  {/* oxlint-disable-next-line nextjs/no-img-element */}
                  <img
                    src={coverUrl(issue.id, 384)}
                    alt=""
                    loading={Math.abs(i - index) < 6 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable={false}
                    className="shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none"
                    style={{
                      height: Math.min(cardH * 0.8, (cardW * 0.84) / issue.a),
                      aspectRatio: String(issue.a),
                      background: issue.c,
                    }}
                  />
                </button>
                <figcaption className="bi-mono mt-3 flex justify-between gap-4">
                  <span className="truncate">{run.name}</span>
                  <span className="text-neutral-500">{issue.y}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="bi-mono mt-6 flex items-baseline justify-between px-6 md:px-12">
          <span className="flex gap-5">
            <button
              type="button"
              className="bi-link"
              onClick={() => go(index - 1)}
            >
              Prev
            </button>
            <button
              type="button"
              className="bi-link"
              onClick={() => go(index + 1)}
            >
              Next
            </button>
          </span>
          <span className="tabular-nums">
            {span.from} <span className="text-neutral-500">[</span>
            {current.issue.y}
            <span className="text-neutral-500">]</span> {span.to}
          </span>
          <a href="#browse" className="bi-link">
            All titles
          </a>
        </div>
      </div>
    </section>
  );
};
