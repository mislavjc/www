'use client';

import { useId } from 'react';

import { issueCount, runs } from '../../lib/data';
import { chronological, span } from '../hero/util';

const W = 1000;
const STEP = W / chronological.length;

const Stripes = ({ x }: { x: number }) => (
  <g transform={'translate(' + x + ' 0)'}>
    {chronological.map(({ issue }, i) => (
      <rect
        key={issue.id}
        x={i * STEP}
        y={0}
        width={STEP + 0.4}
        height={200}
        fill={issue.s}
      />
    ))}
  </g>
);

export const WordmarkFooter = () => {
  const id = useId().replace(/:/g, '');
  return (
    <footer className="mt-40 overflow-hidden pb-8">
      <div className="bi-mono flex justify-between px-6 pb-4 md:px-12">
        <span>Fin.</span>
        <span className="text-neutral-400">
          {issueCount} spines, {span.from}–{span.to}
        </span>
      </div>
      <svg
        viewBox={'0 0 ' + W + ' 196'}
        className="block w-full"
        role="img"
        aria-label="Back Issues"
      >
        <defs>
          <clipPath id={id}>
            <text
              x={W / 2}
              y={172}
              textAnchor="middle"
              textLength={W - 16}
              lengthAdjust="spacingAndGlyphs"
              fontSize={232}
              fontWeight={600}
              letterSpacing={-14}
              style={{ fontFamily: 'var(--bi-sans), system-ui, sans-serif' }}
            >
              Back Issues
            </text>
          </clipPath>
        </defs>
        <g clipPath={'url(#' + id + ')'}>
          <g className="bi-drift">
            <Stripes x={0} />
            <Stripes x={W} />
          </g>
        </g>
      </svg>
      <style>{`
        @keyframes bi-drift { to { transform: translateX(-${W}px); } }
        .bi-drift { animation: bi-drift 160s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .bi-drift { animation: none; } }
      `}</style>
      <div className="bi-mono mt-6 flex flex-wrap justify-between gap-4 px-6 md:px-12">
        <span>{runs.map((run) => run.name).join(' · ')}</span>
        <a
          className="bi-link text-neutral-500"
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
        >
          Internet Archive ↗
        </a>
      </div>
    </footer>
  );
};
