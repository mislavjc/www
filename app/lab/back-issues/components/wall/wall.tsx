import { coverUrl, type Issue, type Run } from '../../lib/data';
import { issueHref, monthYear } from '../browse/meta';

/** Width over height of the well a cover sits in. */
const WELL = 3 / 4;
/** Covers in the first rows load eagerly; the first two ask for priority. */
const EAGER = 16;
const PRIORITY = 2;

export type WallIssue = { run: Run; issue: Issue; at: number };

/**
 * Every issue, oldest first, under a heading per year. Server-rendered and
 * plain: no React state per card, CSS-only hover. Each cover carries what
 * the filter matches on (data-i, data-run, data-y, data-m), and the link
 * carries data-bi-thumb so the Morph flies from it.
 */
export const Wall = ({ issues }: { issues: WallIssue[] }) => {
  const years = new Map<number, WallIssue[]>();
  for (const item of issues) {
    const list = years.get(item.issue.y) ?? [];
    list.push(item);
    years.set(item.issue.y, list);
  }
  let shown = 0;
  return (
    <div id="bi-wall" className="flex flex-col gap-8">
      {[...years].map(([year, list]) => (
        <section
          key={year}
          data-year={year}
          aria-labelledby={'bi-y' + year}
          className="bi-year flex flex-col gap-3"
        >
          <h2 id={'bi-y' + year} className="ds-title tabular-nums">
            {year}
          </h2>
          <ul className="bi-grid">
            {list.map(({ run, issue, at }) => {
              const n = shown++;
              const date = monthYear(issue);
              const tall = issue.a < WELL;
              return (
                <li
                  key={issue.id}
                  className="bi-cover"
                  data-i={at}
                  data-run={run.slug}
                  data-y={issue.y}
                  data-m={issue.m}
                >
                  <div className="bi-well">
                    <a
                      href={issueHref(run, issue)}
                      data-bi-thumb={issue.id}
                      aria-label={run.name + ', ' + date}
                      className="bi-thumb"
                      style={{
                        aspectRatio: String(issue.a),
                        ...(tall ? { height: '100%' } : { width: '100%' }),
                      }}
                    >
                      {/* oxlint-disable-next-line nextjs/no-img-element */}
                      <img
                        src={coverUrl(issue.id, 192)}
                        alt=""
                        loading={n < EAGER ? 'eager' : 'lazy'}
                        fetchPriority={n < PRIORITY ? 'high' : undefined}
                        decoding="async"
                        draggable={false}
                        className="ds-img"
                        style={{ backgroundColor: issue.c }}
                      />
                    </a>
                  </div>
                  <p className="ds-body tabular-nums">{date}</p>
                  <p
                    className="ds-body truncate text-(--ds-muted)"
                    title={run.name}
                  >
                    {run.name}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};
