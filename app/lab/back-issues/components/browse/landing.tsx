'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';

import { runs } from '../../lib/data';
import { useFilterState } from '../../lib/use-filters';
import { FilterBar, SearchField, ViewsRow } from '../controls';
import { Shelf } from '../shelf/shelf';
import { CoverCard } from '../wall/cover-card';

import { fmt, MONTH_NAMES, totals, totalsLine } from './meta';
import { PeopleInView } from './people-in-view';
import { UrlLine } from './url-line';

const NUMBERS = 'no one two three four five six seven eight nine ten'.split(
  ' ',
);

const cap = (word: string) => word[0].toUpperCase() + word.slice(1);

const noop = () => () => {};
/** This month, 1-12. The server renders the build's month; the client swaps in today's. */
const useMonth = () =>
  useSyncExternalStore(
    noop,
    () => new Date().getMonth() + 1,
    () => new Date().getMonth() + 1,
  );

/** One issue per run from this month, the same pick all year, a new one next year. */
const onTheStands = (month: number) => {
  const year = new Date().getFullYear();
  return runs.flatMap((run) => {
    const issues = run.issues.filter((i) => i.m === month);
    if (!issues.length) return [];
    return [{ run, issue: issues[year % issues.length] }];
  });
};

/** The landing (PJC): the name, the whole shelf in colour, search, views, this month. */
export const Landing = () => {
  const { state, count } = useFilterState();
  const month = useMonth();
  const stands = onTheStands(month);

  return (
    <div className="flex flex-col gap-12 md:gap-24">
      <header className="flex flex-col gap-2 pt-12 md:flex-row md:items-end md:justify-between md:gap-12 md:pt-16">
        <h1 className="ds-display">Back Issues</h1>
        <div className="flex flex-col gap-3 md:w-[340px]">
          <p className="ds-num text-(--ds-ink)">{totalsLine}</p>
          <p className="ds-body text-(--ds-muted) max-md:hidden">
            {cap(NUMBERS[totals.runs] ?? String(totals.runs))} magazine runs
            from the Internet Archive, one spine per issue. The{' '}
            {fmt(totals.readable)} public-domain issues from 1930 and earlier
            open in the reader.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-12 md:gap-16">
        <Shelf className="h-60 md:h-[500px]" />
        <SearchField />
      </div>

      <div className="flex flex-col gap-4">
        <ViewsRow />
        <FilterBar />
        <div className="max-md:hidden">
          <UrlLine state={state} count={count} />
        </div>
      </div>

      <PeopleInView />

      <section className="flex flex-col gap-6 md:gap-8">
        <header className="flex items-baseline justify-between gap-6">
          <h2 className="ds-title">
            {MONTH_NAMES[month - 1]}, on{' '}
            {NUMBERS[stands.length] ?? stands.length}{' '}
            {stands.length === 1 ? 'stand' : 'stands'}
          </h2>
          <Link
            href={'/lab/back-issues?month=' + month}
            className="ds-label ds-link shrink-0 underline max-md:hidden"
          >
            This month in history
          </Link>
        </header>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-12 md:gap-y-12">
          {stands.map(({ run, issue }, i) => (
            <li key={issue.id}>
              <CoverCard
                run={run}
                issue={issue}
                size="lg"
                withRun
                eager={i < 3}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
