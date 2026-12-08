import Link from 'next/link';

import { coverUrl, iaUrl, type Issue, type Run } from '../../lib/data';
import { issueHref, monthYear, readableHere } from '../browse/meta';

/** Width over height of the well a cover sits in. */
const WELL = 320 / 434;

/**
 * One issue on a grey well: the cover at its own aspect, the date under it,
 * and READ for an issue the reader opens or ARCHIVE.ORG for the rest.
 */
export const CoverCard = ({
  run,
  issue,
  size = 'md',
  withRun = false,
  dim = false,
  eager = false,
}: {
  run: Run;
  issue: Issue;
  size?: 'md' | 'lg';
  withRun?: boolean;
  dim?: boolean;
  eager?: boolean;
}) => {
  const tall = issue.a < WELL;
  const href = issueHref(run, issue);
  const read = readableHere(issue);
  return (
    <article className={'flex min-w-0 flex-col ' + (dim ? 'opacity-20' : '')}>
      <div
        className={
          'relative flex items-center justify-center rounded-(--ds-radius-card) bg-(--ds-surface) ' +
          (size === 'lg' ? 'p-6 md:p-8' : 'p-3 md:p-4')
        }
      >
        <div
          className="flex w-full items-center justify-center"
          style={{ aspectRatio: String(WELL) }}
        >
          <Link
            href={href}
            data-bi-thumb={issue.id}
            aria-label={run.name + ', ' + issue.label}
            className="block after:absolute after:inset-0"
            style={{
              aspectRatio: String(issue.a),
              ...(tall ? { height: '100%' } : { width: '100%' }),
            }}
          >
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              src={coverUrl(issue.id, 384)}
              srcSet={
                coverUrl(issue.id, 384) +
                ' 384w, ' +
                coverUrl(issue.id, 600) +
                ' 600w'
              }
              sizes={
                size === 'lg'
                  ? '(min-width: 768px) 320px, 40vw'
                  : '(min-width: 768px) 160px, 40vw'
              }
              alt=""
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              className="ds-img size-full rounded-(--ds-radius-object)"
              style={{ backgroundColor: issue.c }}
            />
          </Link>
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2 pt-2">
        <Link
          href={href}
          className="ds-body ds-link bi-hit truncate text-(--ds-ink) tabular-nums text-nowrap!"
        >
          {monthYear(issue)}
        </Link>
        {read ? (
          <Link
            href={href}
            className="ds-body ds-link bi-hit relative shrink-0 text-(--ds-muted) after:absolute after:inset-y-0 after:-right-2 after:-left-6 after:content-['']"
            aria-label={'Read ' + run.name + ', ' + issue.label}
          >
            <span className="max-md:hidden">Read</span>
            <span className="md:hidden">→</span>
          </Link>
        ) : (
          <a
            href={iaUrl(issue.id)}
            target="_blank"
            rel="noreferrer"
            title="Open on archive.org"
            className="ds-body ds-link bi-hit relative shrink-0 text-(--ds-muted) after:absolute after:inset-y-0 after:-right-2 after:-left-6 after:content-['']"
            aria-label={run.name + ', ' + issue.label + ' on archive.org'}
          >
            ↗
          </a>
        )}
      </div>
      {withRun && (
        <p
          title={run.name}
          className="ds-body truncate text-(--ds-muted) text-nowrap!"
        >
          {run.name}
        </p>
      )}
    </article>
  );
};
