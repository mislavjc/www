'use client';

import { useEffect, useMemo, useState } from 'react';
import { IconMagnifyingGlass } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { atlasCell } from '../../lib/atlas';
import {
  type FullTextHit,
  type FullTextIssue,
  hitHref,
  progressLine,
  useFullText,
} from '../../lib/fulltext';
import {
  BASE,
  fmt,
  issueHref,
  lookup,
  monthYear,
  readableHere,
} from '../browse/meta';
import { useInstantSearch } from '../controls';
import { TopNav } from '../nav/top-nav';
import useReader from '../reader/context';
import { Shelf } from '../shelf/shelf';

type Sort = 'pages' | 'oldest';

const Snippet = ({ hit }: { hit: FullTextHit }) => {
  const parts: React.ReactNode[] = [];
  let at = 0;
  hit.hits.forEach(([start, end], i) => {
    if (start > at)
      parts.push(<span key={'t' + i}>{hit.snippet.slice(at, start)}</span>);
    parts.push(
      <strong
        key={'m' + i}
        className="text-(--ds-ink)"
        style={{ fontWeight: 'var(--ds-strong)' }}
      >
        {hit.snippet.slice(start, end)}
      </strong>,
    );
    at = end;
  });
  parts.push(<span key="rest">{hit.snippet.slice(at)}</span>);
  return <>{parts}</>;
};

const Cover = ({ id }: { id: string }) => {
  const { run, issue } = lookup(id)!;
  return (
    <Link
      href={issueHref(run, issue)}
      data-bi-thumb={issue.id}
      aria-label={run.name + ', ' + issue.label}
      className="ds-img block w-10 shrink-0 self-start rounded-(--ds-radius-object) bg-cover pointer-coarse:w-11"
      style={{
        ...atlasCell(
          run,
          run.issues.findIndex((i) => i.id === issue.id),
        ),
        aspectRatio: String(issue.a),
      }}
    />
  );
};

/** One issue's hits: its cover, the first pages that match, and the way in. */
const HitRow = ({
  result,
  query,
  issues,
}: {
  result: FullTextIssue;
  query: string;
  /** Issues in the results, for the reader's "Back to N issues". */
  issues: number;
}) => {
  const { openReader } = useReader();
  const found = lookup(result.issueId);
  if (!found) return null;
  const { run, issue } = found;
  const readable = readableHere(issue);
  const first = result.hits[0];
  const at = (hit: FullTextHit) =>
    hit.page ? 'p. ' + hit.page : 'leaf ' + hit.leaf;
  const shown = result.hits.slice(0, 2);
  return (
    <li className="flex gap-4 border-t border-(--ds-rule) py-5 pointer-coarse:py-6">
      <Cover id={issue.id} />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <Link
            href={issueHref(run, issue)}
            className="ds-label ds-link -mt-5 -mb-1.5 pt-5 pb-1.5 text-(--ds-ink) pointer-coarse:-mt-6 pointer-coarse:pt-6"
          >
            {run.name} · {monthYear(issue)}
          </Link>
          <span className="ds-num shrink-0 text-(--ds-muted)">
            {result.hits.length} {result.hits.length === 1 ? 'page' : 'pages'}
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {shown.map((hit) => (
            <li
              key={hit.leaf + ':' + hit.snippet.length}
              className="flex gap-6 max-md:flex-col max-md:gap-1"
            >
              {readable ? (
                <button
                  type="button"
                  onClick={() =>
                    openReader(issue.id, hit.leaf, {
                      query,
                      hits: result.hits,
                      issues,
                    })
                  }
                  className="ds-num ds-link w-12 shrink-0 -my-1.5 pt-2 pb-1.5 text-left text-(--ds-ink)"
                >
                  {at(hit)}
                </button>
              ) : (
                <a
                  href={hitHref(issue.id, hit.leaf, query)}
                  target="_blank"
                  rel="noreferrer"
                  className="ds-num ds-link w-12 shrink-0 -my-1.5 pt-2 pb-1.5 text-(--ds-ink)"
                >
                  {at(hit)}
                </a>
              )}
              <p className="ds-body line-clamp-2 min-w-0 text-(--ds-muted)">
                <Snippet hit={hit} />
              </p>
            </li>
          ))}
        </ul>
        <p className="flex items-baseline gap-4">
          {first &&
            (readable ? (
              <button
                type="button"
                onClick={() =>
                  openReader(issue.id, first.leaf, {
                    query,
                    hits: result.hits,
                    issues,
                  })
                }
                className="ds-label ds-link -mt-1.5 -mb-5 pt-1.5 pb-5 underline pointer-coarse:-mb-6 pointer-coarse:pb-6"
              >
                Open at {at(first)}
              </button>
            ) : (
              <a
                href={hitHref(issue.id, first.leaf, query)}
                target="_blank"
                rel="noreferrer"
                className="ds-label ds-link -mt-1.5 -mb-5 pt-1.5 pb-5 underline pointer-coarse:-mb-6 pointer-coarse:pb-6"
              >
                Archive.org {at(first)} ↗
              </a>
            ))}
          {result.hits.length > shown.length && (
            <span className="ds-num text-(--ds-muted)">
              + {result.hits.length - shown.length} more{' '}
              {result.hits.length - shown.length === 1 ? 'page' : 'pages'}
            </span>
          )}
        </p>
      </div>
    </li>
  );
};

/** A hit row's shape before its hits arrive: same parts, same line heights, so nothing moves when it fills in. */
const Bar = ({ className }: { className: string }) => (
  <span className={'flex h-[1lh] items-center ' + className}>
    <span className="block h-3 w-full rounded-(--ds-radius-object) bg-(--ds-surface)" />
  </span>
);

const Placeholder = () => (
  <li
    aria-hidden
    className="flex gap-4 border-t border-(--ds-rule) py-5 pointer-coarse:py-6"
  >
    <span className="block h-14 w-10 shrink-0 rounded-(--ds-radius-object) bg-(--ds-surface) pointer-coarse:h-15 pointer-coarse:w-11" />
    <span className="flex min-w-0 flex-1 flex-col gap-3">
      <Bar className="ds-label w-48" />
      {[0, 1].map((i) => (
        <span key={i} className="flex gap-6 max-md:flex-col max-md:gap-1">
          <Bar className="ds-num w-12 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <Bar className="ds-body w-full" />
            <Bar className="ds-body w-2/3" />
          </span>
        </span>
      ))}
      <Bar className="ds-label w-32" />
    </span>
  </li>
);

/** The instant matches beside the full-text lane: issues by title, people by name. */
const Instant = ({ query }: { query: string }) => {
  const results = useInstantSearch(query);
  const issues = results.issues.slice(0, 6);
  const people = results.people.slice(0, 6);
  if (!issues.length && !people.length) return null;
  return (
    <aside className="flex flex-col gap-8">
      {issues.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="ds-label text-(--ds-muted)">
            Issues · {results.issues.length}
          </h2>
          <ul className="flex flex-col gap-3">
            {issues.map((hit) => (
              <li key={hit.id} className="flex gap-3">
                <Cover id={hit.id} />
                <Link
                  href={BASE + '/' + hit.run.slug + '/' + hit.id}
                  className="flex min-w-0 flex-col gap-1"
                >
                  <span className="ds-label text-(--ds-ink)">{hit.title}</span>
                  {hit.quote && (
                    <span className="ds-body text-(--ds-muted)">
                      “{hit.quote}”
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="ds-label text-(--ds-muted)">
            People · {results.people.length}
          </h2>
          <ul className="flex flex-col gap-3">
            {people.map((hit) => (
              <li key={hit.person.id}>
                <Link
                  href={BASE + '/people/' + hit.person.slug}
                  prefetch={false}
                  className="flex flex-col gap-1"
                >
                  <span className="ds-body ds-link text-(--ds-ink)">
                    {hit.person.name}
                  </span>
                  <span className="ds-num text-(--ds-muted)">
                    {fmt(hit.person.total)}{' '}
                    {hit.person.total === 1 ? 'issue' : 'issues'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
};

/** Full-text results (S2 searching, S3 results): pages inside the scans, per issue. */
export const SearchPage = () => {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState(query);
  const [sort, setSort] = useState<Sort>('pages');
  const full = useFullText(query);
  const searching = full.status === 'searching';
  const { stop } = full;

  useEffect(() => {
    if (!searching) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) stop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searching, stop]);

  const issues = useMemo(() => {
    const list = full.issues.filter((i) => lookup(i.issueId));
    if (sort === 'pages' || searching) return list;
    return list.toSorted((a, b) => {
      const x = lookup(a.issueId)!.issue;
      const y = lookup(b.issueId)!.issue;
      return x.y - y.y || x.m - y.m;
    });
  }, [full.issues, sort, searching]);
  const lit = useMemo(
    () => (query.trim() ? new Set(issues.map((i) => i.issueId)) : null),
    [issues, query],
  );
  const span = useMemo(() => {
    if (!issues.length) return '';
    const found = issues.map((i) => lookup(i.issueId)!);
    const years = found.map((x) => x.issue.y);
    const names = [...new Set(found.map((x) => x.run.name))];
    return (
      names.join(', ') + ' ' + Math.min(...years) + '–' + Math.max(...years)
    );
  }, [issues]);
  const pct = full.total ? Math.round((full.done / full.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-8 md:gap-12">
      <TopNav current="search" />
      <div className="max-md:hidden">
        <Shelf lit={lit} className="h-20 md:h-[150px]" />
      </div>
      <search>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            router.replace(
              BASE + '/search?q=' + encodeURIComponent(draft.trim()),
              {
                scroll: false,
              },
            );
          }}
          className="flex items-center gap-4 border-b border-(--ds-ink) pb-6 has-focus-visible:shadow-[0_1px_0_var(--ds-ink)]"
        >
          <IconMagnifyingGlass aria-hidden className="size-6 shrink-0" />
          <label htmlFor="bi-pages" className="sr-only">
            Search inside the pages
          </label>
          <input
            id="bi-pages"
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search inside the pages…"
            autoComplete="off"
            spellCheck={false}
            className="ds-title -my-2.5 min-w-0 flex-1 bg-transparent py-2.5 outline-none placeholder:text-(--ds-faint) pointer-coarse:-my-3 pointer-coarse:py-3"
          />
          {full.status === 'done' ? (
            <span className="ds-num shrink-0 text-(--ds-ink)">
              {fmt(issues.length)} issues
            </span>
          ) : (
            <button
              type="submit"
              className="-my-2.5 flex h-10 shrink-0 items-center gap-2 max-md:hidden"
            >
              <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted)">
                ↵
              </kbd>
              <span className="ds-label">Inside the pages</span>
            </button>
          )}
        </form>
      </search>

      {!query.trim() ? (
        <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
          Type a word and press Enter to search the text of every scanned page
          on the shelf. The Internet Archive answers in a few seconds.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-12">
          <div className="max-md:order-2">
            <Instant query={query} />
          </div>
          <section
            className="flex min-h-[600px] flex-col gap-4"
            aria-busy={searching}
          >
            <header className="flex flex-col gap-3">
              <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <h1 className="ds-title">
                  {searching
                    ? 'Searching inside the scans…'
                    : full.status === 'error'
                      ? 'The archive did not answer'
                      : issues.length
                        ? fmt(full.pages) +
                          (full.pages === 1 ? ' page' : ' pages') +
                          ' in ' +
                          fmt(issues.length) +
                          (issues.length === 1 ? ' issue' : ' issues')
                        : 'No pages mention “' + query.trim() + '”'}
                </h1>
                {!searching && issues.length > 1 && (
                  <fieldset className="flex items-baseline gap-4">
                    <legend className="sr-only">Sort</legend>
                    <span className="ds-label text-(--ds-muted)">Sort</span>
                    {(
                      [
                        ['pages', 'Most pages'],
                        ['oldest', 'Oldest'],
                      ] as const
                    ).map(([key, text]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={sort === key}
                        onClick={() => setSort(key)}
                        className={
                          'ds-label ds-link bi-hit ' +
                          (sort === key
                            ? 'text-(--ds-ink) underline'
                            : 'text-(--ds-muted)')
                        }
                      >
                        {text}
                      </button>
                    ))}
                  </fieldset>
                )}
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <p
                  className="ds-num min-w-0 whitespace-normal text-(--ds-muted)"
                  aria-live="polite"
                >
                  {full.status === 'error'
                    ? 'Try again in a moment.'
                    : searching
                      ? progressLine(full)
                      : span
                        ? span + ' · ' + progressLine(full)
                        : progressLine(full)}
                </p>
                {searching && (
                  <button
                    type="button"
                    onClick={stop}
                    className="-my-2.5 flex h-10 shrink-0 items-center gap-2 pointer-coarse:-my-3 pointer-coarse:h-11"
                  >
                    <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted)">
                      Esc
                    </kbd>
                    <span className="ds-label ds-link">Stop</span>
                  </button>
                )}
              </div>
              {searching && (
                <div className="h-0.5 bg-(--ds-rule)" aria-hidden>
                  <div
                    className="h-full origin-left bg-(--ds-ink) transition-transform duration-(--ds-duration-move) ease-(--ds-ease-move) motion-reduce:transition-none"
                    style={{ transform: 'scaleX(' + pct / 100 + ')' }}
                  />
                </div>
              )}
            </header>
            <ol>
              {issues.map((result) => (
                <HitRow
                  key={result.issueId}
                  result={result}
                  query={query.trim()}
                  issues={issues.length}
                />
              ))}
              {searching &&
                Array.from(
                  { length: Math.max(0, 3 - issues.length) },
                  (_, i) => <Placeholder key={issues.length + i} />,
                )}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
};
