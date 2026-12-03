'use client';

import { useId, useRef } from 'react';

import { issueCount, runs } from '../../lib/data';
import { chronological, span, usePauseOffscreen } from '../hero/util';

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
  const footer = useRef<HTMLElement>(null);
  usePauseOffscreen(footer);
  return (
    <footer ref={footer} className="mt-32 overflow-hidden pb-8">
      <div className="bi-label flex justify-between px-6 pb-4 md:px-12">
        <span>Fin.</span>
        <span className="text-(--bi-muted)">
          {issueCount.toLocaleString('en-US')} spines, {span.from}–{span.to}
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
      <div className="bi-label mt-6 flex flex-wrap justify-between gap-4 px-6 md:px-12">
        <span>{runs.map((run) => run.name).join(' · ')}</span>
        <a
          className="bi-link text-(--bi-muted)"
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
