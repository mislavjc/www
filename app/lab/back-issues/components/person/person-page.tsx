'use client';

import { useMemo, useState } from 'react';
import { IconArrowLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowLeft';
import { IconChainLink1 } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconChainLink1';
import Link from 'next/link';

import { runs } from '../../lib/data';
import { Calendars } from '../browse/calendars';
import { BASE, fmt, lookup, monthYear } from '../browse/meta';
import { Shelf } from '../shelf/shelf';
import { Wall } from '../wall/wall';

import type { CreditLine, PersonData } from './load';

const year = (date?: string) => date?.match(/\d{4}/)?.[0];

const FIRST = 8;

const KIND: Record<CreditLine['kind'], string> = {
  illustration: 'drawings',
  cover: 'covers',
  story: 'stories',
  editor: 'issues edited',
};

/** A person (P05): who they were, their issues lit on the shelf, every credit. */
export const PersonPage = ({ data }: { data: PersonData }) => {
  const { person, ids, lines, covers, collaborators } = data;
  const [copied, setCopied] = useState(false);
  const lit = useMemo(() => new Set(ids), [ids]);
  const issues = ids.map((id) => lookup(id)!);
  const years = issues.map((x) => x.issue.y);
  const from = Math.min(...years);
  const to = Math.max(...years);
  const byRun = runs
    .map((run) => ({
      run,
      n: issues.filter((x) => x.run.slug === run.slug).length,
    }))
    .filter((x) => x.n)
    .toSorted((a, b) => b.n - a.n);
  const mainKind = (['illustration', 'story', 'cover', 'editor'] as const)
    .map((kind) => ({ kind, n: lines.filter((l) => l.kind === kind).length }))
    .toSorted((a, b) => b.n - a.n)[0];
  const listed = lines.filter((l) => l.kind === mainKind.kind);
  const lifespan = [year(person.born), year(person.died)]
    .filter(Boolean)
    .join('–');
  const field = person.n.artist || person.n.cover ? 'artist' : 'writer';
  const filterHref = BASE + '?' + field + '=' + person.slug;
  const surname = person.name.split(' ').at(-1);
  const first = issues
    .map((x) => x.issue)
    .toSorted((a, b) => a.y - b.y || a.m - b.m)
    .slice(0, FIRST);

  const stats: [string, string][] = [
    [fmt(ids.length), ids.length === 1 ? 'issue' : 'issues'],
    ...(mainKind.n
      ? [[fmt(mainKind.n), KIND[mainKind.kind]] as [string, string]]
      : []),
    [
      from === to
        ? String(from)
        : from + '–' + String(to).slice(from === to ? 0 : 2),
      byRun.length === 1
        ? 'in ' + byRun[0].run.name
        : 'across ' + byRun.length + ' runs',
    ],
  ];

  return (
    <article className="flex flex-col gap-8 md:gap-12">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-6 pt-6 md:pt-12"
      >
        <Link
          href={BASE}
          className="-my-3 flex items-center gap-2 py-3 max-md:hidden"
        >
          <IconArrowLeft aria-hidden className="size-3.5" />
          <span className="ds-label ds-link text-(--ds-muted)">
            Back Issues
          </span>
        </Link>
        <Link
          href={BASE + '/people'}
          className="-my-3.5 flex items-center gap-2 py-3.5 md:hidden"
        >
          <IconArrowLeft aria-hidden className="size-3.5" />
          <span className="ds-label ds-link text-(--ds-muted)">People</span>
        </Link>
        <span aria-hidden className="ds-label text-(--ds-muted) max-md:hidden">
          /
        </span>
        <Link
          href={BASE + '/people'}
          className="ds-label ds-link bi-hit text-(--ds-muted) max-md:hidden"
        >
          People
        </Link>
        <span aria-hidden className="ds-label text-(--ds-muted) max-md:hidden">
          /
        </span>
        <span className="ds-label text-(--ds-ink) max-md:hidden">
          {person.name}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() =>
            navigator.clipboard
              .writeText(window.location.href)
              .then(() => setCopied(true))
          }
          className="flex min-h-10 items-center gap-2 pointer-coarse:min-h-11 max-md:min-w-11 max-md:justify-end"
        >
          <IconChainLink1 aria-hidden className="size-3.5" />
          <span className="ds-label ds-link max-md:sr-only" aria-live="polite">
            {copied ? 'Copied' : 'Copy link'}
          </span>
        </button>
      </nav>

      <header className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <p className="ds-label text-(--ds-muted)">
            {[person.role, lifespan].filter(Boolean).join(' · ')}
          </p>
          <h1 className="ds-title">{person.name}</h1>
          {person.summary && (
            <p className="ds-body max-w-[620px] text-(--ds-ink)">
              {person.summary[0].toUpperCase() + person.summary.slice(1)}
              {person.summary.endsWith('.') ? '' : '.'}
            </p>
          )}
          <p className="flex flex-wrap items-center gap-x-8 gap-y-2">
            {person.wikipedia && (
              <a
                href={person.wikipedia}
                target="_blank"
                rel="noreferrer"
                className="ds-label ds-link bi-hit"
              >
                Wikipedia ↗
              </a>
            )}
            {person.wikidata && (
              <a
                href={'https://www.wikidata.org/wiki/' + person.wikidata}
                target="_blank"
                rel="noreferrer"
                className="ds-label ds-link bi-hit max-md:hidden"
              >
                Wikidata {person.wikidata} ↗
              </a>
            )}
            {person.isfdb && (
              <a
                href={'https://www.isfdb.org/cgi-bin/ea.cgi?' + person.isfdb}
                target="_blank"
                rel="noreferrer"
                className="ds-label ds-link bi-hit"
              >
                ISFDB ↗
              </a>
            )}
            <Link
              href={filterHref}
              className="ds-label ds-link bi-hit max-md:hidden"
            >
              Filter the shelf by {surname}
            </Link>
          </p>
        </div>
        <dl className="flex flex-wrap items-start gap-x-8 gap-y-4">
          {stats.map(([value, label], i) => (
            <div
              key={label}
              className={
                'flex flex-col gap-1' + (i > 1 ? ' max-md:hidden' : '')
              }
            >
              <dt className="ds-title order-1 tabular-nums">{value}</dt>
              <dd className="ds-label order-2 text-(--ds-muted)">{label}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section className="flex flex-col gap-6 md:hidden">
        <Shelf lit={lit} only={byRun.map((x) => x.run.slug)} className="h-20" />
        <Wall issues={first} withRun={false} />
        {ids.length > first.length && (
          <Link
            href={filterHref}
            className="ds-label ds-link bi-hit-down self-start"
          >
            All {fmt(ids.length)} issues on the shelf
          </Link>
        )}
      </section>

      <section className="flex flex-col gap-6 max-md:hidden">
        <header className="flex items-baseline gap-4">
          <h2 className="ds-label">Across the runs</h2>
          <p className="ds-num text-(--ds-muted)">
            {fmt(ids.length)} of{' '}
            {fmt(runs.reduce((n, r) => n + r.issues.length, 0))} issues
          </p>
        </header>
        <Shelf lit={lit} className="h-20 md:h-[150px]" />
      </section>

      <section className="flex flex-col gap-6 max-md:hidden">
        <header className="flex flex-wrap items-baseline gap-4 border-t border-(--ds-rule) pt-4">
          <h2 className="ds-label">The wall</h2>
          <p className="ds-num text-(--ds-muted)">
            Their issues in colour, the rest of each year at 20%
          </p>
        </header>
        <Calendars lit={lit} newest={false} single={byRun.length === 1} />
      </section>

      {collaborators.length > 0 && (
        <section className="grid gap-4 border-t border-(--ds-rule) pt-4 max-md:hidden md:grid-cols-[200px_minmax(0,1fr)] md:gap-12">
          <header className="flex flex-col gap-1">
            <h2 className="ds-label">
              {field === 'artist' ? 'Drew for' : 'Drawn by'}
            </h2>
            <p className="ds-label text-(--ds-muted)">
              {field === 'artist'
                ? 'Writers by illustrated stories'
                : 'Artists by illustrated stories'}
            </p>
          </header>
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
            {collaborators.map((c) => (
              <li key={c.slug} className="flex items-baseline gap-2">
                <Link
                  href={BASE + '/people/' + c.slug}
                  prefetch={false}
                  className="ds-body ds-link -my-1.5 py-1.5"
                >
                  {c.name}
                </Link>
                <span className="ds-num text-(--ds-muted)">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {listed.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-(--ds-rule) pt-4 max-md:hidden">
          <header className="flex flex-wrap items-baseline gap-4">
            <h2 className="ds-label">Every one of the {KIND[mainKind.kind]}</h2>
            <p className="ds-num text-(--ds-muted)">
              {fmt(listed.length)} credits · ISFDB
            </p>
          </header>
          <ol className="grid gap-x-8 md:grid-cols-2">
            {listed.map((line, i) => {
              const hit = lookup(line.id)!;
              return (
                <li
                  key={i}
                  className="flex items-baseline gap-4 border-b border-(--ds-rule) py-2"
                >
                  <Link
                    href={
                      BASE +
                      '/' +
                      hit.run.slug +
                      '/' +
                      encodeURIComponent(line.id)
                    }
                    className="ds-num ds-link -my-2.5 w-16 shrink-0 py-2.5 text-(--ds-ink)"
                  >
                    {monthYear(hit.issue)}
                  </Link>
                  <span className="ds-body min-w-0">
                    {line.title}
                    {line.with.length > 0 && (
                      <span aria-hidden className="text-(--ds-faint)">
                        {' · '}
                      </span>
                    )}
                    {line.with.map((w, j) => (
                      <span key={j} className="text-(--ds-muted)">
                        {j > 0 && ', '}
                        {w.slug ? (
                          <Link
                            href={BASE + '/people/' + w.slug}
                            prefetch={false}
                            className="ds-link"
                          >
                            {w.name}
                          </Link>
                        ) : (
                          w.name
                        )}
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {covers.length > 0 && (
        <section className="flex flex-col gap-6 border-t border-(--ds-rule) pt-4 max-md:hidden">
          <header className="flex items-baseline gap-4">
            <h2 className="ds-label">Covers</h2>
            <p className="ds-num text-(--ds-muted)">{fmt(covers.length)}</p>
          </header>
          <Wall
            issues={covers.map((id) => lookup(id)!.issue)}
            columns="grid-cols-3 md:grid-cols-8 xl:grid-cols-10"
          />
        </section>
      )}
    </article>
  );
};
