import { issueCount, runs } from './lib/data';
import { decadeOf } from './lib/filters';

import { Browse, type ShelfRun } from './components/browse/browse';
import { Footer } from './components/footer/footer';
import { SpineStrip } from './components/shelf/shelf';
import { Wall, type WallIssue } from './components/wall/wall';

const offsets = runs.map((_, i) =>
  runs.slice(0, i).reduce((n, run) => n + run.issues.length, 0),
);

/** Every issue, oldest first; ties keep the shelf's run order. */
const wall: WallIssue[] = runs
  .flatMap((run, r) =>
    run.issues.map((issue, i) => ({ run, issue, at: offsets[r] + i })),
  )
  .sort(
    (a, b) => a.issue.y - b.issue.y || a.issue.m - b.issue.m || a.at - b.at,
  );

const shelf: ShelfRun[] = runs.map((run) => ({
  slug: run.slug,
  name: run.name,
  from: run.from,
  to: run.to,
  count: run.issues.length,
}));

const decades = [
  ...wall.reduce((map, { issue }) => {
    const d = decadeOf(issue.y);
    return map.set(d, (map.get(d) ?? 0) + 1);
  }, new Map<string, number>()),
].map(([decade, count]) => ({ decade, count }));

const from = Math.min(...runs.map((run) => run.from));
const to = Math.max(...runs.map((run) => run.to));

/** The one browse page: the magazines, search and decade, then every cover. */
export default function BackIssuesPage() {
  return (
    <div className="px-(--ds-gutter)">
      <main className="flex flex-col gap-8 pt-12 md:gap-12 md:pt-16">
        <header className="flex flex-col gap-2">
          <h1 className="ds-display">Back Issues</h1>
          <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
            {issueCount.toLocaleString('en-US')} issues of six magazines, {from}
            –{to}, scanned by the Internet Archive. Click any cover to read it.
          </p>
        </header>
        <Browse
          runs={shelf}
          strips={Object.fromEntries(
            runs.map((run, r) => [
              run.slug,
              <SpineStrip key={run.slug} run={run} offset={offsets[r]} />,
            ]),
          )}
          decades={decades}
          total={issueCount}
        />
        <Wall issues={wall} />
      </main>
      <Footer />
    </div>
  );
}
