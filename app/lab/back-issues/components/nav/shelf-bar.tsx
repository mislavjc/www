'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { runs } from '../../lib/data';
import { SpineCanvas } from '../hero/spine-canvas';
import { scrollRoot, useBox } from '../hero/util';
import { abbreviate } from '../hero/v5';
import { useQuery } from '../run/header';

const GAP = 2;
const total = runs.reduce((n, run) => n + run.issues.length, 0);

export const ShelfBarNav = ({ current }: { current?: string }) => {
  const header = useRef<HTMLElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const { height: topH } = useBox(top, { width: 1440, height: 64 });
  const strip = useRef<HTMLDivElement>(null);
  const { width } = useBox(strip, { width: 1440, height: 28 });
  const query = useQuery();
  const [compact, setCompact] = useState(false);
  const [hover, setHover] = useState<{ run: number; issue: number } | null>(
    null,
  );

  useEffect(() => {
    const root = scrollRoot(header.current);
    if (!root) return;
    const onScroll = () => setCompact(root.scrollTop > 24);
    onScroll();
    root.addEventListener('scroll', onScroll, { passive: true });
    return () => root.removeEventListener('scroll', onScroll);
  }, []);

  const unit = (width - GAP * (runs.length - 1)) / total;
  const segments = runs.reduce<{ left: number; width: number }[]>(
    (list, run) => {
      const prev = list.at(-1);
      const left = prev ? prev.left + prev.width + GAP : 0;
      return [...list, { left, width: run.issues.length * unit }];
    },
    [],
  );
  const focus =
    hover?.run ?? (current ? runs.findIndex((r) => r.slug === current) : -1);
  const hovered = hover ? runs[hover.run].issues[hover.issue] : null;

  return (
    <header
      ref={header}
      className="sticky top-0 z-40 bg-white transition-transform duration-200 ease-[var(--bi-move)] motion-reduce:transition-none"
      style={{ transform: compact ? 'translateY(' + -topH + 'px)' : 'none' }}
    >
      <div
        ref={top}
        inert={compact}
        className="bi-mono px-6 transition-opacity duration-150 ease-out md:px-12"
        style={{ opacity: compact ? 0 : 1 }}
      >
        <div className="flex items-baseline justify-between gap-6 pt-6 pb-5 md:pt-8">
          <Link
            href={'/lab/back-issues' + query}
            className="bi-link text-[15px] normal-case tracking-[-0.01em]"
            style={{ fontFamily: 'var(--bi-sans)' }}
          >
            Back Issues
          </Link>
          <nav className="flex gap-5">
            <Link
              href="/lab/back-issues#browse"
              className="bi-link hidden sm:inline"
            >
              Browse
            </Link>
            <Link href="/lab/back-issues#runs" className="bi-link">
              All runs
            </Link>
            <a
              href="https://archive.org/details/magazine_rack"
              target="_blank"
              rel="noreferrer"
              className="bi-link hidden sm:inline"
            >
              Archive ↗
            </a>
          </nav>
        </div>
      </div>
      <nav aria-label="Runs" className="relative">
        <div className="bi-mono relative h-6">
          {runs.map((run, i) => {
            const seg = segments[i];
            const full = run.name.length * 7.6 + 8 < seg.width;
            const lit = focus === -1 || focus === i;
            return (
              <span
                key={run.slug}
                className="absolute bottom-1.5 truncate pl-1.5 transition-colors duration-150"
                style={{
                  left: seg.left,
                  width: seg.width,
                  color: lit ? '#0a0a0a' : '#737373',
                }}
              >
                {hover?.run === i && hovered && seg.width > 150
                  ? (full ? run.name : abbreviate(run)) + ' · ' + hovered.label
                  : full
                    ? run.name
                    : abbreviate(run)}
              </span>
            );
          })}
        </div>
        <div
          ref={strip}
          className="flex h-[28px] w-full"
          style={{ gap: GAP }}
          onPointerLeave={() => setHover(null)}
        >
          {runs.map((run, i) => (
            <Link
              key={run.slug}
              href={'/lab/back-issues/' + run.slug + query}
              aria-label={run.name + ', ' + run.from + '–' + run.to}
              aria-current={current === run.slug ? 'page' : undefined}
              className="relative block h-full transition-opacity duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a0a0a]"
              style={{
                width: segments[i].width,
                opacity: focus === -1 || focus === i ? 1 : 0.32,
              }}
              onPointerMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const n = run.issues.length;
                const issue = Math.max(
                  0,
                  Math.min(
                    n - 1,
                    Math.floor(((event.clientX - rect.left) / rect.width) * n),
                  ),
                );
                setHover({ run: i, issue });
              }}
            >
              <SpineCanvas issues={run.issues} />
              {hover?.run === i ? (
                <span
                  className="pointer-events-none absolute -top-1 bottom-0 w-[2px] bg-[#0a0a0a]"
                  style={{ left: (hover.issue + 0.5) * unit - 1 }}
                />
              ) : null}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
};
