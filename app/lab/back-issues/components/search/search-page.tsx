'use client';

import { useMemo, useState } from 'react';
import { IconMagnifyingGlass } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { atlasCell } from '../../lib/atlas';
import { iaUrl, runs } from '../../lib/data';
import {
  fmt,
  issueHref,
  lookup,
  monthYear,
  readableHere,
} from '../browse/meta';
import { TopNav } from '../nav/top-nav';
import useReader from '../reader/context';
import { Shelf } from '../shelf/shelf';

import { Snippet } from './snippet';
import { type IssueHits, usePages } from './use-pages';

type Sort = 'pages' | 'oldest';

const HitRow = ({ hits }: { hits: IssueHits }) => {
  const { openReader } = useReader();
  const found = lookup(hits.id)!;
  const { run, issue } = found;
  const readable = readableHere(issue);
  const first = hits.pages[0];
  const open = (leaf?: number) =>
    readable ? (
      <button
        type="button"
        onClick={() => openReader(issue.id, leaf)}
        className="ds-label ds-link -my-3 py-3 underline"
      >
        Open at {first?.page ? 'p. ' + first.page : 'the first hit'}
      </button>
    ) : (
      <a
        href={iaUrl(issue.id) + (leaf === undefined ? '' : '/page/n' + leaf)}
        target="_blank"
        rel="noreferrer"
        className="ds-label ds-link -my-3 py-3 underline"
      >
        Open on archive.org ↗
      </a>
    );
  return (
    <li className="flex gap-6 border-t border-(--ds-rule) py-6 max-md:gap-4">
      <Link
        href={issueHref(run, issue)}
        data-bi-thumb={issue.id}
        aria-label={run.name + ', ' + issue.label}
        className="ds-img block w-16 shrink-0 self-start rounded-(--ds-radius-object) bg-cover max-md:w-12"
        style={{
          ...atlasCell(
            run,
            run.issues.findIndex((i) => i.id === issue.id),
          ),
          aspectRatio: String(issue.a),
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <Link
            href={issueHref(run, issue)}
            className="ds-label ds-link text-(--ds-ink)"
          >
            {run.name} · {monthYear(issue)}
          </Link>
          <span className="ds-num shrink-0 text-(--ds-muted)">
            {hits.total} {hits.total === 1 ? 'page' : 'pages'}
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {hits.pages.map((hit, i) => (
            <li key={i} className="flex gap-6 max-md:flex-col max-md:gap-1">
              <span className="ds-num w-12 shrink-0 pt-1 text-(--ds-ink)">
                {hit.page ? 'p. ' + hit.page : ''}
              </span>
              <p className="ds-body min-w-0 text-(--ds-muted)">
                <Snippet text={hit.snippet} />
              </p>
            </li>
          ))}
        </ul>
        <p className="flex items-baseline gap-4">
          {open(first?.leaf)}
          {hits.total > hits.pages.length && (
            <span className="ds-num text-(--ds-muted)">
              + {hits.total - hits.pages.length} more{' '}
              {hits.total - hits.pages.length === 1 ? 'page' : 'pages'}
            </span>
          )}
        </p>
      </div>
    </li>
  );
};

/** Full-text results (S2 loading, S3 results): pages inside the scans, per issue. */
export const SearchPage = () => {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState(query);
  const [sort, setSort] = useState<Sort>('pages');
  const result = usePages(query);

  const issues = useMemo(() => {
    if (result.status !== 'done') return [];
    if (sort === 'pages') return result.issues;
    return result.issues.toSorted((a, b) => {
      const x = lookup(a.id)!.issue;
      const y = lookup(b.id)!.issue;
      return x.y - y.y || x.m - y.m;
    });
  }, [result, sort]);
  const lit = useMemo(
    () =>
      result.status === 'done' ? new Set(result.issues.map((i) => i.id)) : null,
    [result],
  );
  const span = issues.length
    ? (() => {
        const years = issues.map((i) => lookup(i.id)!.issue.y);
        const names = [...new Set(issues.map((i) => lookup(i.id)!.run.name))];
        return (
          names.join(', ') + ' ' + Math.min(...years) + '–' + Math.max(...years)
        );
      })()
    : '';

  return (
    <div className="flex flex-col gap-12 md:gap-16">
      <TopNav current="search" />
      <div className="max-md:hidden">
        <Shelf lit={lit} className="h-[280px]" />
      </div>
      <search>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            router.replace(
              '/lab/back-issues/search?q=' + encodeURIComponent(draft.trim()),
              {
                scroll: false,
              },
            );
          }}
          className="flex items-center gap-4 border-b border-(--ds-ink) pb-6"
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
            className="ds-title min-w-0 flex-1 bg-transparent outline-none placeholder:text-(--ds-faint)"
          />
          {result.status === 'done' && (
            <span className="ds-num shrink-0 text-(--ds-ink)">
              {fmt(result.issues.length)} issues
            </span>
          )}
        </form>
      </search>

      {result.status === 'idle' && (
        <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
          Type a word and press Enter to search the text of every scanned page
          on the shelf. The Internet Archive answers in a few seconds.
        </p>
      )}
      {result.status === 'loading' && (
        <div className="flex flex-col gap-4" aria-live="polite">
          <p className="ds-title text-(--ds-faint)">
            Searching inside the pages…
          </p>
          <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
            The archive reads{' '}
            {fmt(runs.reduce((n, r) => n + r.issues.length, 0))} scans for “
            {query}”. This takes five to ten seconds the first time.
          </p>
          <ul aria-hidden className="flex flex-col">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="flex gap-6 border-t border-(--ds-rule) py-6"
              >
                <span className="block h-22 w-16 rounded-(--ds-radius-object) bg-(--ds-surface)" />
                <span className="flex flex-1 flex-col gap-3">
                  <span className="block h-4 w-48 rounded-(--ds-radius-object) bg-(--ds-surface)" />
                  <span className="block h-4 w-full rounded-(--ds-radius-object) bg-(--ds-surface)" />
                  <span className="block h-4 w-2/3 rounded-(--ds-radius-object) bg-(--ds-surface)" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.status === 'error' && (
        <p className="ds-body text-(--ds-muted)" aria-live="polite">
          The archive did not answer. Try again in a moment.
        </p>
      )}
      {result.status === 'done' && (
        <section className="flex flex-col gap-6" aria-live="polite">
          <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-2">
              <h1 className="ds-title">
                {result.issues.length
                  ? fmt(result.pages) +
                    (result.pages === 1 ? ' page' : ' pages') +
                    ' in ' +
                    fmt(result.issues.length) +
                    (result.issues.length === 1 ? ' issue' : ' issues')
                  : 'No pages mention “' + query + '”'}
              </h1>
              {span && (
                <p className="ds-num text-(--ds-muted)">
                  {span} · sorted by {sort === 'pages' ? 'matches' : 'date'}
                </p>
              )}
            </div>
            {issues.length > 1 && (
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
                      'ds-label ds-link -my-3 py-3 ' +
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
          </header>
          <ol>
            {issues.map((hits) => (
              <HitRow key={hits.id} hits={hits} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};
