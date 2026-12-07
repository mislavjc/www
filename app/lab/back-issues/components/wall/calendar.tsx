'use client';

import Link from 'next/link';

import { atlasCell } from '../../lib/atlas';
import { MONTHS, type Issue, type Run } from '../../lib/data';
import { issueHref } from '../browse/meta';

/**
 * A run as a calendar: one row per year, twelve months across, each cell the
 * cover in that slot. Issues outside `lit` stay in their own colour at 20%.
 */
export const Calendar = ({
  run,
  lit,
  from,
  to,
  newest = false,
  title,
}: {
  run: Run;
  lit: Set<string> | null;
  from: number;
  to: number;
  newest?: boolean;
  title?: React.ReactNode;
}) => {
  const slots = new Map<string, { issue: Issue; index: number }>();
  run.issues.forEach((issue, index) => {
    if (issue.y < from || issue.y > to) return;
    const key = issue.y + '-' + issue.m;
    const taken = slots.get(key);
    if (!taken || (lit && !lit.has(taken.issue.id) && lit.has(issue.id)))
      slots.set(key, { issue, index });
  });
  const years: number[] = [];
  for (let y = from; y <= to; y++) years.push(y);
  if (newest) years.reverse();

  return (
    <section className="flex flex-col gap-4">
      {title}
      <div
        aria-hidden
        className="grid grid-cols-[64px_repeat(12,minmax(0,1fr))] gap-2 max-md:hidden"
      >
        <span />
        {MONTHS.map((m) => (
          <span key={m} className="ds-label text-(--ds-muted)">
            {m}
          </span>
        ))}
      </div>
      <ol className="flex flex-col gap-4">
        {years.map((year) => (
          <li
            key={year}
            className="grid grid-cols-6 gap-1 [content-visibility:auto] [contain-intrinsic-size:auto_136px] md:grid-cols-[64px_repeat(12,minmax(0,1fr))] md:gap-2"
          >
            <span className="ds-num col-span-6 text-(--ds-ink) md:col-span-1">
              {year}
            </span>
            {MONTHS.map((month, i) => {
              const slot = slots.get(year + '-' + (i + 1));
              if (!slot)
                return (
                  <span
                    key={month}
                    className="aspect-[98.7/136] rounded-(--ds-radius-object) bg-(--ds-surface)"
                  />
                );
              const { issue, index } = slot;
              const on = !lit || lit.has(issue.id);
              return (
                <Link
                  key={month}
                  href={issueHref(run, issue)}
                  data-bi-thumb={issue.id}
                  aria-label={run.name + ', ' + issue.label}
                  tabIndex={on ? undefined : -1}
                  className={
                    'ds-img ds-press aspect-[98.7/136] rounded-(--ds-radius-object) bg-cover ' +
                    (on ? '' : 'opacity-20')
                  }
                  style={atlasCell(run, index)}
                />
              );
            })}
          </li>
        ))}
      </ol>
    </section>
  );
};
