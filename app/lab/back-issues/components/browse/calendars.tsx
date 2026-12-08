'use client';

import Link from 'next/link';

import { runs } from '../../lib/data';
import { Calendar } from '../wall/calendar';

import { fmt } from './meta';

/**
 * The calendar wall: for each run with a match, the years its matches span,
 * twelve months across (years without one are folded), matches in colour and the rest at 20%.
 */
export const Calendars = ({
  lit,
  newest,
  single,
}: {
  lit: Set<string>;
  newest: boolean;
  single: boolean;
}) => (
  <div className="flex flex-col gap-12">
    {runs.map((run) => {
      const hits = run.issues.filter((issue) => lit.has(issue.id));
      if (!hits.length) return null;
      const from = Math.min(...hits.map((i) => i.y));
      const to = Math.max(...hits.map((i) => i.y));
      return (
        <Calendar
          key={run.slug}
          run={run}
          lit={lit}
          years={[...new Set(hits.map((i) => i.y))].toSorted((a, b) => a - b)}
          newest={newest}
          title={
            single ? undefined : (
              <h3 className="flex items-baseline gap-4">
                <Link
                  href={'/lab/back-issues?run=' + run.slug}
                  className="ds-label ds-link bi-hit text-(--ds-ink)"
                >
                  {run.name}
                </Link>
                <span className="ds-num text-(--ds-muted)">
                  {fmt(hits.length)} of {fmt(run.issues.length)} ·{' '}
                  {from === to ? from : from + '–' + to}
                </span>
              </h3>
            )
          }
        />
      );
    })}
  </div>
);
