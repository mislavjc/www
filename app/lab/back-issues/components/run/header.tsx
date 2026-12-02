'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';

import { isReadable, publicDomainBefore, runs, type Run } from '../../lib/data';
import { Letters } from '../letters';

export const monthIndex = (run: Run, y: number, m: number) =>
  (y - run.from) * 12 + (m - 1);

export const runMonths = (run: Run) => (run.to - run.from + 1) * 12;

export const runStats = (run: Run) => {
  const have = new Set(run.issues.map((i) => i.y));
  const missingYears = [];
  for (let y = run.from; y <= run.to; y++)
    if (!have.has(y)) missingYears.push(y);
  const sorted = run.issues
    .map((i) => monthIndex(run, i.y, i.m))
    .toSorted((a, b) => a - b);
  let longest = 0;
  for (let i = 1; i < sorted.length; i++)
    longest = Math.max(longest, sorted[i] - sorted[i - 1] - 1);
  return {
    missingYears,
    longest,
    readable: run.issues.filter(isReadable).length,
  };
};

const noop = () => () => {};

/** Current ?query, so run links keep the chosen variants. */
export const useQuery = () =>
  useSyncExternalStore(
    noop,
    () => window.location.search,
    () => '',
  );

export const clampAspect = (a: number) => Math.min(0.86, Math.max(0.64, a));

export const RunHeader = ({ run }: { run: Run }) => {
  const query = useQuery();
  const index = runs.indexOf(run);
  const prev = runs[(index - 1 + runs.length) % runs.length];
  const next = runs[(index + 1) % runs.length];
  const { missingYears, longest, readable } = runStats(run);
  const stats: [string, React.ReactNode][] = [
    ['Issues', run.issues.length],
    ['Years', run.from + '–' + run.to],
    [
      'Gaps',
      (missingYears.length
        ? missingYears.length + ' yrs missing'
        : 'No missing years') +
        (longest > 2 ? ', longest ' + longest + ' mo' : ''),
    ],
    ['Place', run.place],
    [
      'Source',
      <a
        key="source"
        className="bi-link underline decoration-neutral-300 underline-offset-[3px]"
        href={'https://archive.org/details/' + run.collection}
        target="_blank"
        rel="noreferrer"
      >
        archive.org/{run.collection}
      </a>,
    ],
  ];
  return (
    <header className="px-6 pt-16 md:px-12 md:pt-24">
      <h1 className="bi-display text-[clamp(40px,11vw,184px)]">
        <Letters text={run.name} />
      </h1>
      <dl className="bi-mono mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-neutral-200 pt-3 md:mt-14 md:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-neutral-400">{label}</dt>
            <dd className="mt-1">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="bi-mono mt-8 flex flex-col gap-3 md:flex-row md:items-baseline md:justify-between">
        <span className="max-w-[62ch] text-neutral-500">
          {readable
            ? readable +
              ' issues before ' +
              publicDomainBefore +
              ' are public domain and open here, page by page. The rest link out to archive.org.'
            : 'No issue here is public domain yet, so every cover links out to archive.org.'}
        </span>
        <nav className="flex shrink-0 gap-5">
          <Link
            className="bi-link"
            href={'/lab/back-issues/' + prev.slug + query}
          >
            ← {prev.name}
          </Link>
          <Link
            className="bi-link"
            href={'/lab/back-issues/' + next.slug + query}
          >
            {next.name} →
          </Link>
        </nav>
      </div>
    </header>
  );
};
