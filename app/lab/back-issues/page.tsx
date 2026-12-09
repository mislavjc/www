import { preload } from 'react-dom';

import { issueCount, runs } from './lib/data';
import { decadeOf } from './lib/filters';

import { Browse, type ShelfRun } from './components/browse/browse';
import { Footer } from './components/footer/footer';
import { WALL_URL } from './components/wall/cards';
import { Wall } from './components/wall/wall';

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

/** The one browse page: the magazines, search and decade, then every cover. */
export default function BackIssuesPage() {
  preload(WALL_URL, {
    as: 'fetch',
    crossOrigin: 'anonymous',
    fetchPriority: 'low',
  });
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
        <Browse runs={shelf} decades={decades} total={issueCount} />
        <Wall />
      </main>
      <Footer />
    </div>
  );
}
