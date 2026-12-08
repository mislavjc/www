'use client';

import { useMemo } from 'react';

import { resultsSentence } from '../../lib/sentence';
import { useFilterState } from '../../lib/use-filters';
import { FilterBar, ViewsRow } from '../controls';
import { TopNav } from '../nav/top-nav';
import { Shelf } from '../shelf/shelf';
import { Wall } from '../wall/wall';

import { Calendars } from './calendars';
import { lookup } from './meta';
import { NoResults } from './no-results';
import { ordered } from './order';
import { ResultsHeader } from './results-header';
import { UrlLine } from './url-line';

/**
 * The shelf with filters on (A1–A4): matches lit on the shelf, the bar that
 * built them, the sentence they read as, and the results as a calendar wall
 * or a wall of covers. A handful of matches also get big cards first.
 */
export const Browse = () => {
  const { state, set, facts, matching, count } = useFilterState();
  const issues = useMemo(
    () =>
      ordered(
        [...matching].map((id) => lookup(id)!.issue),
        state.sort,
        state.shuffle,
      ),
    [matching, state.sort, state.shuffle],
  );
  const span = issues.length
    ? Math.min(...issues.map((i) => i.y)) +
      '–' +
      Math.max(...issues.map((i) => i.y))
    : '';
  const runCount = new Set(
    facts.facts.filter((f) => matching.has(f.id)).map((f) => f.run),
  ).size;
  const change = (next: typeof state) => set(next, { push: true });

  return (
    <div className="flex flex-col gap-12 md:gap-16">
      <TopNav current="shelf" />
      <Shelf lit={matching} className="h-36 md:h-[360px]" />
      <div className="flex flex-col gap-4">
        <ViewsRow />
        <FilterBar />
        <div className="max-md:hidden">
          <UrlLine state={state} count={count} />
        </div>
      </div>
      {count === 0 ? (
        <NoResults state={state} facts={facts.facts} onChange={change} />
      ) : (
        <section className="flex flex-col gap-12">
          <ResultsHeader
            sentence={resultsSentence(state, count)}
            detail={
              span
                ? span + (runCount > 1 ? ' · ' + runCount + ' runs' : '')
                : undefined
            }
            state={state}
            onChange={(next) => set(next)}
          />
          {state.layout === 'wall' ? (
            <Wall issues={issues} />
          ) : (
            <>
              {count <= 12 && (
                <Wall
                  issues={issues}
                  withRun={runCount > 1}
                  size="md"
                  columns="grid-cols-2 md:grid-cols-6"
                />
              )}
              <div className={count <= 12 ? 'max-md:hidden' : ''}>
                <Calendars
                  lit={matching}
                  newest={state.sort === 'newest'}
                  single={runCount === 1}
                />
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
