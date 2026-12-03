'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { atlasStyle } from '../../lib/atlas';
import { coverUrl, isReadable, MONTHS, type Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

import { clampAspect, monthIndex, RunHeader, runMonths } from './header';

const FRAME = 140;

export const FlipbookRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const n = run.issues.length;
  const total = runMonths(run);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const scrubbing = useRef(false);
  const startAt = useRef(0);
  const issue = run.issues[index];
  const aspect = clampAspect(issue.a);

  useEffect(() => {
    for (const offset of [1, 2, 3, -1]) {
      const next = run.issues[index + offset];
      if (next) new Image().src = coverUrl(next.id, 600);
    }
  }, [index, run]);

  useEffect(() => {
    if (!playing) return;
    const clock = { from: -1, frame: 0 };
    const step = (now: number) => {
      if (clock.from < 0) clock.from = now;
      const next = Math.min(
        n - 1,
        startAt.current + Math.floor((now - clock.from) / FRAME),
      );
      setIndex(next);
      if (next >= n - 1) setPlaying(false);
      else clock.frame = requestAnimationFrame(step);
    };
    clock.frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(clock.frame);
  }, [playing, n]);

  const at = (clientX: number) => {
    const rect = track.current!.getBoundingClientRect();
    const month = ((clientX - rect.left) / rect.width) * total;
    let best = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(
        monthIndex(run, run.issues[i].y, run.issues[i].m) + 0.5 - month,
      );
      const b = Math.abs(
        monthIndex(run, run.issues[best].y, run.issues[best].m) + 0.5 - month,
      );
      if (d < b) best = i;
    }
    return best;
  };

  const toggle = () => {
    if (playing) return setPlaying(false);
    const from = index >= n - 1 ? 0 : index;
    startAt.current = from;
    setIndex(from);
    setPlaying(true);
  };

  const onDown = (event: PointerEvent) => {
    scrubbing.current = true;
    setPlaying(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    setIndex(at(event.clientX));
  };
  const onMove = (event: PointerEvent) => {
    if (scrubbing.current) setIndex(at(event.clientX));
  };

  return (
    <>
      <RunHeader run={run} />
      <section className="px-6 pb-24 pt-14 md:px-12 md:pt-20">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:gap-16">
          <button
            type="button"
            aria-label={'Open ' + issue.label}
            className="relative mx-auto block w-full max-w-[min(100%,calc(64vh*0.76))] shrink-0 lg:mx-0 lg:w-auto"
            style={{
              aspectRatio: String(aspect),
              height: 'min(64vh, 660px)',
              maxHeight: '120vw',
            }}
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
              aria-hidden
              className="absolute inset-0"
              style={{
                ...atlasStyle(run, index, 88),
                backgroundSize: 3200 + '% auto',
                backgroundPosition:
                  ((index % 32) / 31) * 100 +
                  '% ' +
                  (Math.floor(index / 32) /
                    Math.max(1, Math.ceil(n / 32) - 1)) *
                    100 +
                  '%',
                imageRendering: 'auto',
              }}
            />
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              key={issue.id}
              src={coverUrl(issue.id, 600)}
              alt={issue.label}
              draggable={false}
              decoding="async"
              onLoad={() => setLoaded(issue.id)}
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                opacity: loaded === issue.id ? 1 : 0,
                transition: playing ? 'none' : 'opacity 150ms ease-out',
              }}
            />
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-8">
            <p className="bi-display text-[clamp(72px,12vw,200px)] tabular-nums">
              {MONTHS[issue.m - 1]}
              <br />
              {issue.y}
            </p>
            <dl className="bi-mono grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
              <dt className="text-neutral-500">Issue</dt>
              <dd className="tabular-nums">
                {index + 1} of {n}
              </dd>
              <dt className="text-neutral-500">Opens</dt>
              <dd>
                {isReadable(issue) ? 'Here, page by page' : 'On archive.org'}
              </dd>
            </dl>
            <div className="bi-mono flex gap-5">
              <button
                type="button"
                className="bi-link"
                onClick={() => {
                  setPlaying(false);
                  setIndex((i) => Math.max(0, i - 1));
                }}
              >
                Prev
              </button>
              <button
                type="button"
                className="bi-link"
                aria-current={playing}
                onClick={toggle}
              >
                {playing ? 'Pause' : 'Play the run'}
              </button>
              <button
                type="button"
                className="bi-link"
                onClick={() => {
                  setPlaying(false);
                  setIndex((i) => Math.min(n - 1, i + 1));
                }}
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <div
          ref={track}
          role="slider"
          tabIndex={0}
          aria-label={run.name + ' issue'}
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={index + 1}
          aria-valuetext={issue.label}
          className="relative mt-14 h-20 cursor-ew-resize touch-none select-none outline-none focus-visible:ring-1 focus-visible:ring-neutral-900 md:h-28"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={() => (scrubbing.current = false)}
          onPointerCancel={() => (scrubbing.current = false)}
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (step) {
              event.preventDefault();
              setPlaying(false);
              setIndex((i) =>
                Math.min(
                  n - 1,
                  Math.max(0, i + step * (event.shiftKey ? 12 : 1)),
                ),
              );
            }
            if (event.key === ' ') {
              event.preventDefault();
              toggle();
            }
          }}
        >
          {run.issues.map((item, i) => (
            <span
              key={item.id}
              aria-hidden
              className="absolute bottom-0 top-0"
              style={{
                ...atlasStyle(run, i, 112, 6, 0.3),
                left: (monthIndex(run, item.y, item.m) * 100) / total + '%',
                width: 'calc(' + 100 / total + '% + 0.5px)',
                opacity: Math.abs(i - index) < 1 ? 1 : 0.35,
              }}
            />
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-2 -top-2 w-px bg-neutral-900"
            style={{
              left:
                ((monthIndex(run, issue.y, issue.m) + 0.5) * 100) / total + '%',
            }}
          />
        </div>
        <div className="bi-mono mt-4 flex justify-between text-neutral-500">
          <span>{run.from}</span>
          <span>{run.to}</span>
        </div>
      </section>
    </>
  );
};
