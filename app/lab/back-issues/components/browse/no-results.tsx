'use client';

import { useMemo } from 'react';
import { IconArrowLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowLeft';
import { IconArrowsRepeat } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowsRepeat';
import { IconCrossSmall } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCrossSmall';
import { useShortcut } from '@ui-sdk/react/shortcuts';
import { useRouter } from 'next/navigation';

import { runs } from '../../lib/data';
import {
  decadeOf,
  type Facts,
  facetCounts,
  getFilter,
  type FilterState,
  isList,
  type ListField,
  matches,
  removeFilter,
  setFilter,
} from '../../lib/filters';
import { resultsSentence } from '../../lib/sentence';
import { Wall } from '../wall/wall';

import { fmt, lookup } from './meta';
import { valueName } from './names';
import { ordered } from './order';

const valuesOf =
  (field: ListField) =>
  (facts: Facts): Iterable<string> => {
    switch (field) {
      case 'run':
        return [facts.run];
      case 'decade':
        return [decadeOf(facts.y)];
      case 'colour':
        return [facts.hue];
      case 'artist':
        return facts.artists;
      case 'writer':
        return facts.writers;
      case 'story':
        return facts.stories;
    }
  };

const count = (state: FilterState, all: Facts[]) =>
  all.reduce((n, f) => n + (matches(state, f) ? 1 : 0), 0);

const fieldName: Record<string, string> = {
  run: 'run',
  decade: 'decade',
  colour: 'colour',
  artist: 'artist',
  writer: 'writer',
  story: 'story',
  read: 'readable here',
  month: 'month',
  first: 'first issues',
};

const chipText = (state: FilterState, i: number) => {
  const f = state.filters[i];
  if (!isList(f)) return fieldName[f.field];
  return (
    fieldName[f.field] +
    (f.op === 'not' ? ' is not ' : ' is ') +
    f.values.map((v) => valueName(f.field, v)).join(', ')
  );
};

/** "No Weird Tales by Virgil Finlay yet.", or plainer when it cannot say. */
const headline = (state: FilterState) => {
  const run = getFilter(state, 'run');
  const by = getFilter(state, 'artist') ?? getFilter(state, 'writer');
  const what =
    run && run.op === 'is'
      ? run.values.map((v) => valueName('run', v)).join(' or ')
      : 'issues';
  const who =
    by && by.op === 'is'
      ? ' by ' + by.values.map((v) => valueName(by.field, v)).join(' or ')
      : '';
  return run || who
    ? 'No ' + what + who + ' yet.'
    : 'Nothing on the shelf matches.';
};

/**
 * Zero results: say what is missing, and the ways out with what each gives,
 * then the nearest reachable view.
 */
export const NoResults = ({
  state,
  facts,
  onChange,
}: {
  state: FilterState;
  facts: Facts[];
  onChange: (state: FilterState) => void;
}) => {
  const router = useRouter();
  useShortcut('mod+z', () => router.back(), {
    description: 'Undo last filter',
  });
  const plan = useMemo(() => {
    const removals = state.filters
      .map((f, i) => {
        const next = removeFilter(state, f.field);
        return { i, next, n: count(next, facts) };
      })
      .filter((r) => r.n > 0)
      .toSorted((a, b) => a.n - b.n);
    const last = state.filters.findLast(isList);
    let change: {
      next: FilterState;
      n: number;
      value: string;
      field: ListField;
    } | null = null;
    if (last) {
      const counts = facetCounts(
        state,
        facts,
        last.field,
        valuesOf(last.field),
      );
      const best = [...counts]
        .filter(([v]) => !last.values.includes(v) && v)
        .toSorted((a, b) => b[1] - a[1])[0];
      if (best)
        change = {
          next: setFilter(state, {
            field: last.field,
            op: 'is',
            values: [best[0]],
          }),
          n: best[1],
          value: best[0],
          field: last.field,
        };
    }
    return { removal: removals[0], change };
  }, [state, facts]);

  const nearest = useMemo(
    () =>
      plan.removal ??
      (plan.change ? { next: plan.change.next, n: plan.change.n } : null),
    [plan],
  );
  const nearestIssues = useMemo(() => {
    if (!nearest) return [];
    const ids = facts.filter((f) => matches(nearest.next, f)).map((f) => f.id);
    return ordered(
      ids.map((id) => lookup(id)!.issue),
      nearest.next.sort,
    ).slice(0, 8);
  }, [nearest, facts]);

  const runsIn = (next: FilterState) => {
    const slugs = new Set(
      facts.filter((f) => matches(next, f)).map((f) => f.run),
    );
    return slugs.size === 1
      ? ', all in ' + runs.find((r) => slugs.has(r.slug))!.name
      : '';
  };

  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-8 border-t border-(--ds-rule) pt-4 md:grid-cols-2 md:gap-12">
        <div className="flex flex-col gap-4">
          <h2 className="ds-title">{headline(state)}</h2>
          <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
            None of the {fmt(facts.length)} issues pass every filter at once.
            Contents and credits are still arriving from the ISFDB import, so
            some of these will fill in. Here is what the filters can reach now.
          </p>
        </div>
        <ul className="flex flex-col gap-1">
          {plan.removal && (
            <li>
              <button
                type="button"
                onClick={() => onChange(plan.removal.next)}
                className="flex min-h-10 items-center gap-3 text-left max-md:min-h-11"
              >
                <IconCrossSmall aria-hidden className="size-3.5 shrink-0" />
                <span className="ds-label text-(--ds-muted)">Remove</span>
                <span className="ds-label ds-link">
                  {chipText(state, plan.removal.i)}
                </span>
                <span className="ds-num text-(--ds-muted)">
                  → {fmt(plan.removal.n)} issues{runsIn(plan.removal.next)}
                </span>
              </button>
            </li>
          )}
          {plan.change && (
            <li>
              <button
                type="button"
                onClick={() => onChange(plan.change!.next)}
                className="flex min-h-10 items-center gap-3 text-left max-md:min-h-11"
              >
                <IconArrowsRepeat aria-hidden className="size-3.5 shrink-0" />
                <span className="ds-label text-(--ds-muted)">Change</span>
                <span className="ds-label ds-link">
                  {fieldName[plan.change.field]} to{' '}
                  {valueName(plan.change.field, plan.change.value)}
                </span>
                <span className="ds-num text-(--ds-muted)">
                  → {fmt(plan.change.n)} issues
                </span>
              </button>
            </li>
          )}
          <li>
            <button
              type="button"
              onClick={() => router.back()}
              aria-keyshortcuts="Meta+Z"
              className="flex min-h-10 items-center gap-3 text-left max-md:min-h-11"
            >
              <IconArrowLeft aria-hidden className="size-3.5 shrink-0" />
              <span className="ds-label ds-link">Undo last filter</span>
              <kbd
                aria-hidden
                className="ds-label rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted)"
              >
                ⌘Z
              </kbd>
            </button>
          </li>
        </ul>
      </div>
      {nearest && nearestIssues.length > 0 && (
        <section className="flex flex-col gap-12">
          <header className="flex flex-wrap items-baseline gap-4 border-t border-(--ds-rule) pt-4">
            <h3 className="ds-label">Nearest</h3>
            <p className="ds-num text-(--ds-muted)">
              {resultsSentence(nearest.next, nearest.n)}
            </p>
          </header>
          <Wall issues={nearestIssues} withRun={false} />
        </section>
      )}
    </div>
  );
};
