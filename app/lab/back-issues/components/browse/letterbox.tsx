'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { getRun, runs, type Run } from '../../lib/data';
import { scrollRoot } from '../hero/util';
import { DARK, DARK_INK, DARK_LABEL } from '../hero/v5';
import { useOpenIssue } from '../reader/context';

const W = 116;
const H = 160;
const GAP = 4;
const SHOWN = ['arts-architecture', 'weird-tales', 'amazing-stories', 'byte'];
const DRIFT = 260;

const Row = ({
  run,
  dir,
  onHover,
}: {
  run: Run;
  dir: 1 | -1;
  onHover: (index: number | null) => void;
}) => {
  const open = useOpenIssue();
  const scroller = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = scroller.current!;
    el.scrollLeft = Math.max(
      0,
      (el.scrollWidth - el.clientWidth) * (dir > 0 ? 0.18 : 0.42),
    );
  }, [dir]);

  useEffect(() => {
    if (reduced) return;
    const el = scroller.current!;
    const root = scrollRoot(el);
    if (!root) return;
    const state = { x: 0, frame: 0 };
    const goal = () => {
      const rect = el.getBoundingClientRect();
      const p = (rect.top + rect.height / 2) / root.clientHeight - 0.5;
      return Math.max(-1, Math.min(1, p)) * DRIFT * dir;
    };
    const tick = () => {
      const g = goal();
      state.x += (g - state.x) * 0.12;
      if (Math.abs(g - state.x) < 0.2) state.x = g;
      track.current!.style.transform = 'translate3d(' + state.x + 'px,0,0)';
      state.frame = state.x === g ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!state.frame) state.frame = requestAnimationFrame(tick);
    };
    state.x = goal();
    tick();
    root.addEventListener('scroll', kick, { passive: true });
    return () => {
      cancelAnimationFrame(state.frame);
      root.removeEventListener('scroll', kick);
    };
  }, [dir, reduced]);

  return (
    <div
      ref={scroller}
      className="overflow-x-auto overflow-y-hidden py-4 [scrollbar-width:none]"
      onPointerLeave={() => onHover(null)}
    >
      <div
        ref={track}
        className="flex w-max will-change-transform"
        style={{ gap: GAP, paddingInline: DRIFT + 8 }}
      >
        {run.issues.map((issue, index) => (
          <button
            key={issue.id}
            type="button"
            aria-label={run.name + ', ' + issue.label}
            className="group relative shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-white"
            style={{ width: W, height: H }}
            onPointerEnter={() => onHover(index)}
            onFocus={() => onHover(index)}
            onBlur={() => onHover(null)}
            onClick={(event) =>
              open({
                run,
                issue,
                from: event.currentTarget.getBoundingClientRect(),
                source: 'cover',
              })
            }
          >
            <span
              className="absolute inset-0 transition-transform duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-y-2.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
              style={atlasStyle(run, index, H, W, 0)}
            />
          </button>
        ))}
      </div>
    </div>
  );
};

export const LetterboxBrowse = () => {
  const shown = SHOWN.map((slug) => getRun(slug)!);
  const rest = runs.filter((run) => !SHOWN.includes(run.slug));
  const [hover, setHover] = useState<{ slug: string; index: number } | null>(
    null,
  );

  return (
    <section
      id="browse"
      className="mt-24 md:mt-32"
      style={{ background: DARK, color: DARK_INK }}
    >
      <h2 className="px-6 pt-16 pb-10 text-[clamp(56px,7.8vw,112px)] font-medium leading-[0.93] tracking-[-0.055em] md:px-12 md:pt-24 md:pb-14">
        Facing out.
      </h2>
      {shown.map((run, r) => {
        const active =
          hover?.slug === run.slug ? run.issues[hover.index] : null;
        return (
          <div key={run.slug}>
            <div
              className="bi-mono flex h-9 items-center justify-between gap-6 px-6 md:px-12"
              style={{ color: DARK_LABEL }}
            >
              <span className="truncate">
                <span style={{ color: DARK_INK }}>{run.name}</span> · {run.from}
                –{run.to}
                <span className="hidden sm:inline">
                  {' '}
                  · {run.issues.length} covers
                </span>
              </span>
              <span className="flex shrink-0 gap-5">
                {active ? (
                  <span className="tabular-nums" style={{ color: DARK_INK }}>
                    {active.label}
                  </span>
                ) : null}
                <Link
                  href={'/lab/back-issues/' + run.slug}
                  className="bi-link hidden sm:inline"
                >
                  The run →
                </Link>
              </span>
            </div>
            <Row
              run={run}
              dir={r % 2 ? -1 : 1}
              onHover={(index) =>
                setHover(index === null ? null : { slug: run.slug, index })
              }
            />
          </div>
        );
      })}
      <div
        className="bi-mono px-6 pt-6 pb-16 md:px-12 md:pb-24"
        style={{ color: DARK_LABEL }}
      >
        <span>
          Also on the shelf:{' '}
          {rest.map((run, i) => (
            <span key={run.slug}>
              <Link
                href={'/lab/back-issues/' + run.slug}
                className="bi-link"
                style={{ color: DARK_INK }}
              >
                {run.name}
              </Link>
              {i < rest.length - 1 ? ', ' : ''}
            </span>
          ))}
        </span>
      </div>
    </section>
  );
};
