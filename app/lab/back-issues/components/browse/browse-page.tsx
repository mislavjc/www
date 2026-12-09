import { issueCount, runs } from '../../lib/data';
import { decadeOf, serialize, DEFAULT_SORT } from '../../lib/filters';
import { Footer } from '../footer/footer';
import { hintCount, hintHtml } from '../wall/hint';
import { Wall } from '../wall/wall';

import { Browse, type ShelfRun } from './browse';

/** Shelf names that fit a phone's three columns. */
const SHORT: Record<string, string> = {
  'arts-architecture': 'A&A',
  'amazing-stories': 'Amazing',
  'worlds-of-if': 'If',
  gradjevinar: 'Građ.',
};

const shelf: ShelfRun[] = runs.map((run) => ({
  slug: run.slug,
  name: run.name,
  short: SHORT[run.slug] ?? run.name,
  from: run.from,
  to: run.to,
  count: run.issues.length,
}));

const decades = [
  ...runs
    .flatMap((run) => run.issues)
    .reduce((map, issue) => {
      const d = decadeOf(issue.y);
      return map.set(d, (map.get(d) ?? 0) + 1);
    }, new Map<string, number>()),
]
  .toSorted(([a], [b]) => a.localeCompare(b))
  .map(([decade, count]) => ({ decade, count }));

const from = Math.min(...runs.map((run) => run.from));
const to = Math.max(...runs.map((run) => run.to));
const intro =
  issueCount.toLocaleString('en-US') +
  ' issues of six magazines, ' +
  from +
  '–' +
  to +
  ', scanned by the Internet Archive. Open any cover to read it.';

/** A filter key's state: `run`, `decade` or `run_decade`. */
const stateOf = (key: string) => {
  const [first, second] = key.split('_');
  const decade = /^\d{3}0s$/.test(first) ? first : (second ?? '');
  const run = decade === first ? '' : first;
  return { q: '', runs: run ? [run] : [], decade, sort: DEFAULT_SORT };
};

/**
 * The one browse page: the magazines, search and decade, then every cover.
 * With a filter key (the page the proxy serves for a single run, decade or
 * run in a decade) the HTML carries that filter's first screen and state.
 */
export async function BrowsePage({ filter }: { filter?: string }) {
  const html = filter ? await hintHtml(filter) : '';
  const served = html
    ? { search: serialize(stateOf(filter!)), count: hintCount(filter!) }
    : undefined;
  return (
    <div className="px-(--ds-gutter)">
      <a href="#bi-wall" className="bi-skip ds-body">
        Skip to covers
      </a>
      <main className="flex flex-col gap-6 pt-8 md:gap-12 md:pt-16">
        <header className="flex flex-col gap-2">
          <h1 className="ds-display">Back Issues</h1>
          <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
            {intro}
          </p>
        </header>
        <Browse
          runs={shelf}
          decades={decades}
          total={issueCount}
          served={served}
        />
        <Wall hint={html} />
      </main>
      <Footer />
    </div>
  );
}
