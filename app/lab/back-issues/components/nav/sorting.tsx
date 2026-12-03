'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';

import { runs } from '../../lib/data';
import { chronological } from '../hero/util';

const hue = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max - min < 0.08) return 400 + max;
  const d = max - min;
  const h =
    max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

const STACK = Array.from({ length: 11 }, (_, i) => {
  const { issue } =
    chronological[Math.floor(((i + 0.5) / 11) * chronological.length)];
  return { id: issue.id, colour: issue.p, width: 20 + (issue.a - 0.6) * 40 };
});
const SORTED = [...STACK].sort((a, b) => hue(a.colour) - hue(b.colour));

export const SortingNav = ({ current }: { current?: string }) => {
  const reduced = useReducedMotion();
  const [sorted, setSorted] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  return (
    <header className="flex items-center justify-between px-6 pt-6 md:px-12 md:pt-8">
      <Link
        href="/lab/back-issues"
        className="group flex items-center gap-3"
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          setKeyboard(false);
          setSorted(true);
        }}
        onPointerLeave={() => setSorted(false)}
        onFocus={(event) => {
          setKeyboard(event.currentTarget.matches(':focus-visible'));
          setSorted(true);
        }}
        onBlur={() => setSorted(false)}
      >
        <span className="flex w-[30px] flex-col items-start gap-[1.5px]">
          {(sorted ? SORTED : STACK).map((bar) => (
            <motion.span
              key={bar.id}
              layout
              transition={
                reduced || keyboard
                  ? { duration: 0 }
                  : { duration: 0.25, ease: [0.645, 0.045, 0.355, 1] }
              }
              className="block h-[2.5px]"
              style={{ width: bar.width, backgroundColor: bar.colour }}
            />
          ))}
        </span>
        <span className="flex flex-col">
          <span
            className="text-[15px] leading-none tracking-[-0.01em] group-hover:underline group-hover:underline-offset-[3px]"
            style={{ fontFamily: 'var(--bi-sans)' }}
          >
            Back Issues
          </span>
          <span className="bi-mono mt-1 text-[10px] text-neutral-500">
            {sorted ? 'Sorted by colour' : 'Sorted by date'}
          </span>
        </span>
      </Link>
      <nav className="bi-mono flex gap-5">
        {runs.map((run) => (
          <Link
            key={run.slug}
            href={'/lab/back-issues/' + run.slug}
            className="bi-link hidden lg:inline"
            aria-current={current === run.slug}
          >
            {run.name}
          </Link>
        ))}
        <Link href="/lab/back-issues#runs" className="bi-link lg:hidden">
          All runs
        </Link>
      </nav>
    </header>
  );
};
