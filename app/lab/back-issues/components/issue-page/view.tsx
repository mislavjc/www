'use client';

import { useEffect, useState } from 'react';
import { IconArrowLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowLeft';
import Link from 'next/link';

import { atlasCell } from '../../lib/atlas';
import {
  iaUrl,
  type Issue,
  ISFDB_CREDIT,
  type Run,
  runs,
} from '../../lib/data';
import type { ContentsEntry, IssueDetail, PersonRef } from '../../lib/model';
import {
  BASE,
  issueHref,
  MONTH_NAMES,
  monthYear,
  readableHere,
  runOf,
  tierOf,
} from '../browse/meta';
import useReader from '../reader/context';

import { IssueCover } from './cover';
import { hueOf } from './hue';
import { rightsLine } from './rights';
import type { IssuePeople, IssuePerson } from './types';

type Props = {
  run: Run;
  issue: Issue;
  detail?: IssueDetail | null;
  people: IssuePeople;
  mode: 'page' | 'overlay';
  onClose?: () => void;
};

/** House names that are not people: they get no card in People in this issue. */
const PSEUDONYMS = new Set([
  'the-editor',
  'various',
  'uncredited',
  'anonymous',
]);

const personHref = (person: IssuePerson) => BASE + '/people/' + person.slug;

const archivePage = (id: string, leaf?: number) =>
  iaUrl(id) + (leaf === undefined ? '' : '/page/n' + leaf);

const Name = ({
  person,
  people,
  className = '',
}: {
  person: PersonRef;
  people: IssuePeople;
  className?: string;
}) => {
  const found = people[person.id];
  const text = person.as ?? found?.name ?? 'Unknown';
  if (!found || found.minor) return <span className={className}>{text}</span>;
  return (
    <Link
      href={personHref(found)}
      prefetch={false}
      className={'ds-link underline decoration-(--ds-rule) ' + className}
    >
      {text}
    </Link>
  );
};

const Names = ({
  refs,
  people,
}: {
  refs: PersonRef[];
  people: IssuePeople;
}) => (
  <>
    {refs.map((ref, i) => (
      <span key={ref.id + '-' + i}>
        {i > 0 && (i === refs.length - 1 ? ' and ' : ', ')}
        <Name person={ref} people={people} />
      </span>
    ))}
  </>
);

/** A section of the issue page: its label column, then the content. */
const Section = ({
  title,
  note,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section
    data-bi-stagger
    className="grid gap-4 border-t border-(--ds-rule) pt-4 md:grid-cols-[200px_minmax(0,1fr)] md:gap-12"
  >
    <header className="flex flex-col gap-1">
      <h2 className="ds-label text-(--ds-ink)">{title}</h2>
      {note && <p className="ds-body text-(--ds-muted)">{note}</p>}
    </header>
    <div className="min-w-0">{children}</div>
  </section>
);

const Fact = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-baseline justify-between gap-6 border-b border-(--ds-rule) py-2">
    <dt className="ds-label shrink-0 text-(--ds-muted)">{label}</dt>
    <dd className="ds-body min-w-0 text-right text-(--ds-ink) tabular-nums">
      {children}
    </dd>
  </div>
);

const Thumb = ({
  issue,
  className = '',
}: {
  issue: Issue;
  className?: string;
}) => {
  const run = runOf(issue);
  return (
    <Link
      href={issueHref(run, issue)}
      data-bi-thumb={issue.id}
      aria-label={run.name + ', ' + issue.label}
      className={
        'ds-img ds-press block rounded-(--ds-radius-object) bg-cover ' +
        className
      }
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

/** A small cover with its date and run under it. */
const Tile = ({ issue, sub }: { issue: Issue; sub?: string }) => (
  <li className="flex min-w-0 flex-col gap-1">
    <Thumb issue={issue} />
    <span className="ds-body truncate text-(--ds-ink) tabular-nums text-nowrap!">
      {monthYear(issue)}
    </span>
    {sub && (
      <span
        title={sub}
        className="ds-body truncate text-(--ds-muted) text-nowrap!"
      >
        {sub}
      </span>
    )}
  </li>
);

/** An ad's box before its crop loads: its own aspect, at most 320px tall. */
const adBox = (aspect: number) => ({
  aspectRatio: String(aspect),
  width: 'min(100%, ' + Math.round(320 * aspect) + 'px)',
});

const lede = (detail: IssueDetail | null | undefined, people: IssuePeople) => {
  if (detail?.description) return detail.description.split(/(?<=\.)\s/)[0];
  const stories = (detail?.contents ?? []).filter(
    (e) => e.writers.length && !/letters|editorial|poem/i.test(e.type ?? ''),
  );
  if (!stories.length) return undefined;
  const lead = stories[0];
  const by = (e: ContentsEntry) =>
    e.writers.map((w) => w.as ?? people[w.id]?.name).filter(Boolean)[0];
  const others = [...new Set(stories.slice(1).map(by).filter(Boolean))].slice(
    0,
    3,
  );
  const cover = detail?.cover
    .map((c) => c.as ?? people[c.id]?.name)
    .filter(Boolean)[0];
  return (
    '“' +
    lead.title +
    '”' +
    (by(lead) ? ' by ' + by(lead) : '') +
    ' leads ' +
    (stories.length > 1 ? stories.length + ' stories' : 'the issue') +
    (others.length
      ? ', with ' + others.join(', ').replace(/, ([^,]*)$/, ' and $1')
      : '') +
    (cover ? '. Cover by ' + cover + '.' : '.')
  );
};

const nearestInTime = (issue: Issue, pool: Issue[], n: number) =>
  pool
    .toSorted(
      (a, b) =>
        Math.abs(a.y * 12 + a.m - (issue.y * 12 + issue.m)) -
        Math.abs(b.y * 12 + b.m - (issue.y * 12 + issue.m)),
    )
    .slice(0, n);

/**
 * One issue in full (PT0, Q4J): cover and palette, the facts, the way in
 * (the paper reader for tier A, archive.org otherwise), the rights line,
 * contents, people, and the issues around it. The full route renders it as
 * a page; the modal route wraps it as an overlay.
 */
export const IssueDetailView = ({
  run,
  issue,
  detail,
  people,
  onClose,
}: Props) => {
  const { openReader } = useReader();
  const [allPeople, setAllPeople] = useState(false);
  const tier = tierOf(issue);
  const readable = readableHere(issue);
  const index = run.issues.findIndex((i) => i.id === issue.id);
  const prev = run.issues[index - 1];
  const next = run.issues[index + 1];
  const month = MONTH_NAMES[issue.m - 1] ?? '';
  const rights = rightsLine(issue, tier);
  const contents = detail?.contents ?? [];
  const closeHref = BASE + '?run=' + run.slug;

  useEffect(() => {
    if (!readable) return;
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'r' || event.key === 'R') openReader(issue.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [readable, openReader, issue.id]);

  const ids = new Set<number>();
  for (const ref of [
    ...(detail?.editors ?? []),
    ...(detail?.cover ?? []),
    ...contents.flatMap((e) => [...e.writers, ...e.artists]),
  ])
    ids.add(ref.id);
  const cast = [...ids]
    .map((id) => people[id])
    .filter((p) => p && !p.minor && !PSEUDONYMS.has(p.slug));
  const shownCast = allPeople ? cast : cast.slice(0, 12);

  const sameMonth = runs
    .filter((r) => r.slug !== run.slug)
    .flatMap((r) => r.issues.filter((i) => i.y === issue.y && i.m === issue.m));
  const hue = hueOf(issue);
  const sameColour = nearestInTime(
    issue,
    runs
      .filter((r) => r.slug !== run.slug)
      .flatMap((r) => r.issues)
      .filter((i) => hueOf(i) === hue),
    6,
  );
  const neighbours = run.issues.slice(Math.max(0, index - 5), index + 6);
  const firstPage = detail?.pageMap
    ? Object.entries(detail.pageMap).toSorted((a, b) => a[1] - b[1])[0]
    : undefined;

  return (
    <article className="flex flex-col gap-12 px-(--ds-gutter) pb-16">
      <nav aria-label="Issue" className="flex items-center gap-6 pt-6">
        <Link
          href={closeHref}
          className="-my-3 flex items-center gap-2 py-3 pointer-coarse:-my-3.5 pointer-coarse:py-3.5"
        >
          <IconArrowLeft aria-hidden className="size-3.5" />
          <span className="ds-body ds-link text-(--ds-muted) max-md:hidden">
            Back Issues
          </span>
          <span className="ds-body ds-link text-(--ds-ink) md:hidden">
            {run.name}
          </span>
        </Link>
        <span aria-hidden className="ds-body text-(--ds-faint) max-md:hidden">
          /
        </span>
        <Link
          href={closeHref}
          className="ds-body ds-link bi-hit text-(--ds-ink) max-md:hidden"
        >
          {run.name}
        </Link>
        <span className="flex-1" />
        {prev && (
          <Link
            href={issueHref(run, prev)}
            replace
            scroll={false}
            aria-keyshortcuts="ArrowLeft"
            aria-label={'Previous issue, ' + prev.label}
            className="flex h-10 items-center gap-2 max-md:hidden"
          >
            <span className="ds-body text-(--ds-ink) tabular-nums">
              {monthYear(prev)}
            </span>
            <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted)">
              ←
            </kbd>
          </Link>
        )}
        {next && (
          <Link
            href={issueHref(run, next)}
            replace
            scroll={false}
            aria-keyshortcuts="ArrowRight"
            aria-label={'Next issue, ' + next.label}
            className="flex h-10 items-center gap-2 max-md:hidden"
          >
            <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted)">
              →
            </kbd>
            <span className="ds-body text-(--ds-ink) tabular-nums">
              {monthYear(next)}
            </span>
          </Link>
        )}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-keyshortcuts="Escape"
            className="flex h-10 items-center justify-end gap-2 max-md:h-11 max-md:min-w-11"
          >
            <span className="ds-body ds-link">Close</span>
            <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted) max-md:hidden">
              Esc
            </kbd>
          </button>
        ) : (
          <Link
            href={closeHref}
            aria-keyshortcuts="Escape"
            className="flex h-10 items-center justify-end gap-2 max-md:h-11 max-md:min-w-11"
          >
            <span className="ds-body ds-link">Close</span>
            <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted) max-md:hidden">
              Esc
            </kbd>
          </Link>
        )}
      </nav>

      <div className="grid items-start gap-6 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12">
        <div className="flex flex-col gap-6 max-md:w-[220px]">
          <IssueCover
            run={run}
            issue={issue}
            alt={run.name + ', ' + issue.label + ', cover'}
          />
          <ul
            aria-label="Palette"
            className="flex items-start gap-3 max-md:hidden"
          >
            {[issue.p, issue.c, issue.s].map((colour, i) => (
              <li key={i} className="flex flex-col gap-1">
                <span
                  className="block h-6 w-12 rounded-(--ds-radius-object)"
                  style={{ backgroundColor: colour }}
                />
                <span className="ds-num text-(--ds-muted)">{colour}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex max-w-[640px] flex-col gap-4">
          <div data-bi-stagger className="flex flex-col gap-2">
            <p className="ds-label text-(--ds-muted)">
              {run.name} · {run.place}
              {detail?.vol ? (
                <span className="md:hidden"> · {detail.vol}</span>
              ) : null}
            </p>
            <h1 tabIndex={-1} data-bi-heading className="ds-title outline-none">
              {month} {issue.y}
            </h1>
          </div>
          {lede(detail, people) && (
            <p data-bi-stagger className="ds-body ds-measure text-(--ds-ink)">
              {lede(detail, people)}
            </p>
          )}
          <dl
            data-bi-stagger
            className="mt-2 flex flex-col border-t border-(--ds-rule) max-md:hidden"
          >
            {detail?.vol && <Fact label="Volume">{detail.vol}</Fact>}
            {detail?.price && <Fact label="Price">{detail.price}</Fact>}
            {(detail?.pages || issue.leaves || detail?.leaves) && (
              <Fact label="Pages">
                {[detail?.leaves ?? issue.leaves, detail?.pages]
                  .filter(Boolean)
                  .join(' · ')}
              </Fact>
            )}
            {!!detail?.editors.length && (
              <Fact label="Editor">
                <Names refs={detail.editors} people={people} />
              </Fact>
            )}
            {!!detail?.cover.length && (
              <Fact label="Cover">
                <Names refs={detail.cover} people={people} />
              </Fact>
            )}
          </dl>

          <div data-bi-stagger className="flex flex-col gap-2">
            {readable ? (
              <>
                <button
                  type="button"
                  onClick={() => openReader(issue.id)}
                  aria-keyshortcuts="R"
                  className="ds-title ds-link bi-hit-up self-start text-left underline decoration-1 underline-offset-4 max-md:hidden"
                >
                  Read the issue →
                </button>
                <button
                  type="button"
                  onClick={() => openReader(issue.id)}
                  className="flex min-h-11 items-center justify-between border-y border-(--ds-ink) md:hidden"
                >
                  <span className="ds-body">Read the issue →</span>
                  {issue.leaves && (
                    <span className="ds-body text-(--ds-muted) tabular-nums">
                      {issue.leaves} pages
                    </span>
                  )}
                </button>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 max-md:hidden">
                  <span className="ds-body text-(--ds-muted)">
                    Opens the paper reader at the cover · R
                  </span>
                  <a
                    href={iaUrl(issue.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="ds-body ds-link bi-hit"
                  >
                    Open on archive.org ↗
                  </a>
                </div>
              </>
            ) : (
              <>
                <a
                  href={iaUrl(issue.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="ds-title ds-link bi-hit-up self-start underline decoration-1 underline-offset-4 max-md:hidden"
                >
                  Open on archive.org ↗
                </a>
                <a
                  href={iaUrl(issue.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center justify-between border-y border-(--ds-ink) md:hidden"
                >
                  <span className="ds-body">Open on archive.org ↗</span>
                </a>
                <p className="ds-body text-(--ds-muted) max-md:hidden">
                  Pages stay on archive.org. Each contents line opens the exact
                  page there.
                </p>
              </>
            )}
          </div>
          <p
            data-bi-stagger
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <span className="ds-label text-(--ds-ink)">{rights.label}</span>
            <span className="ds-body text-(--ds-muted)">{rights.note}</span>
          </p>
        </div>
      </div>

      {contents.length > 0 && (
        <Section
          title="Contents"
          note={
            contents.length +
            ' entries · ' +
            (detail?.source === 'isfdb'
              ? 'ISFDB'
              : detail?.source === 'ocr'
                ? 'OCR'
                : 'Archive') +
            (readable ? ' · page → reader' : ' · page → archive.org')
          }
        >
          <ol>
            {contents.map((entry, i) => {
              const action = readable ? (
                <button
                  type="button"
                  onClick={() => openReader(issue.id, entry.leaf)}
                  className="ds-body ds-link -mx-1 -my-2.5 px-1 py-2.5 whitespace-nowrap max-md:-my-4 max-md:py-4 pointer-coarse:inline-flex pointer-coarse:min-w-11 pointer-coarse:justify-end"
                  aria-label={
                    'Read ' +
                    entry.title +
                    (entry.page ? ', page ' + entry.page : '')
                  }
                >
                  <span className="max-md:hidden">
                    Read{entry.page ? ' p. ' + entry.page : ''}{' '}
                  </span>
                  →
                </button>
              ) : (
                <a
                  href={archivePage(issue.id, entry.leaf)}
                  target="_blank"
                  rel="noreferrer"
                  className="ds-body ds-link -mx-1 -my-2.5 px-1 py-2.5 whitespace-nowrap max-md:-my-4 max-md:py-4 pointer-coarse:inline-flex pointer-coarse:min-w-11 pointer-coarse:justify-end"
                  aria-label={entry.title + ' on archive.org'}
                >
                  <span className="max-md:hidden">
                    Archive.org{entry.page ? ' p. ' + entry.page : ''}{' '}
                  </span>
                  ↗
                </a>
              );
              return (
                <li
                  key={i}
                  className="flex items-baseline gap-4 border-b border-(--ds-rule) py-2 max-md:py-3"
                >
                  <span className="ds-num w-8 shrink-0 text-right text-(--ds-muted)">
                    {entry.page}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-baseline md:gap-6">
                    <div className="flex min-w-0 flex-col gap-1 md:w-1/2 md:shrink-0 md:flex-row md:items-baseline md:gap-3">
                      <span className="ds-body text-(--ds-ink)">
                        {entry.title}
                        {entry.part ? ' (' + entry.part + ')' : ''}
                      </span>
                      {entry.type && (
                        <span className="ds-body text-(--ds-muted) max-md:hidden">
                          {entry.type}
                        </span>
                      )}
                    </div>
                    <span className="ds-body min-w-0 text-(--ds-muted) md:flex-1">
                      <Names refs={entry.writers} people={people} />
                      {entry.artists.length > 0 && (
                        <span className="max-md:hidden">
                          {entry.writers.length > 0 && (
                            <span className="text-(--ds-muted)"> · ill. </span>
                          )}
                          <Names refs={entry.artists} people={people} />
                        </span>
                      )}
                    </span>
                  </div>
                  {action}
                </li>
              );
            })}
          </ol>
        </Section>
      )}

      {cast.length > 0 && (
        <Section
          title="People in this issue"
          note="Every name links to its person page"
        >
          <ul className="grid gap-x-6 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-5">
            {shownCast.map((person) => (
              <li
                key={person.id}
                className="flex flex-col gap-1 border-b border-(--ds-rule) py-3"
              >
                <Link
                  href={personHref(person)}
                  prefetch={false}
                  className="ds-body ds-link bi-hit self-start text-(--ds-ink) underline decoration-(--ds-rule)"
                >
                  {person.name}
                </Link>
                <p className="ds-body line-clamp-2 text-(--ds-muted)">
                  {person.summary ??
                    (person.wikidata
                      ? 'No Wikipedia article · Wikidata only'
                      : 'No summary yet')}
                </p>
                <p className="flex flex-wrap items-center gap-x-4">
                  <span className="ds-body text-(--ds-muted) tabular-nums">
                    {person.total} {person.total === 1 ? 'issue' : 'issues'}
                  </span>
                  {person.wikipedia && (
                    <a
                      href={person.wikipedia}
                      target="_blank"
                      rel="noreferrer"
                      className="ds-body ds-link bi-hit"
                    >
                      Wikipedia ↗
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
          {cast.length > shownCast.length && (
            <button
              type="button"
              onClick={() => setAllPeople(true)}
              className="ds-body ds-link mt-4 min-h-10 pointer-coarse:min-h-11"
            >
              All {cast.length} people
            </button>
          )}
        </Section>
      )}

      {detail?.serials?.map((serial) => (
        <Section key={serial.title} title="Serial" note={serial.title}>
          <ul className="grid grid-cols-4 gap-x-3 gap-y-4 md:grid-cols-8 lg:grid-cols-10">
            {serial.parts.map((part) => {
              const found = runOf(part.id)?.issues.find(
                (i) => i.id === part.id,
              );
              if (!found) return null;
              return (
                <Tile
                  key={part.id}
                  issue={found}
                  sub={
                    part.part + (part.id === issue.id ? ' · this issue' : '')
                  }
                />
              );
            })}
          </ul>
        </Section>
      ))}

      <Section title="Same month, other runs" note={month + ' ' + issue.y}>
        {sameMonth.length ? (
          <ul className="grid grid-cols-4 gap-x-3 gap-y-4 md:grid-cols-8 lg:grid-cols-10">
            {sameMonth.map((other) => (
              <Tile key={other.id} issue={other} sub={runOf(other).name} />
            ))}
          </ul>
        ) : (
          <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
            Nothing else on the shelf was on the stands in {month} {issue.y}.{' '}
            <Link
              href={BASE + '?month=' + issue.m}
              className="ds-link text-(--ds-ink) underline"
            >
              Every {month} across the runs
            </Link>
          </p>
        )}
      </Section>

      {sameColour.length > 0 && (
        <Section
          title="Same colour"
          note={
            hue[0].toUpperCase() +
            hue.slice(1) +
            ' · nearest in time, other runs'
          }
        >
          <ul className="grid grid-cols-4 gap-x-3 gap-y-4 md:grid-cols-8 lg:grid-cols-10">
            {sameColour.map((other) => (
              <Tile key={other.id} issue={other} sub={runOf(other).name} />
            ))}
          </ul>
        </Section>
      )}

      {readable && !!detail?.ads?.length && (
        <Section title="Period ads" note="Cropped live from the scan (IIIF)">
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {detail.ads.map((ad) => (
              <li key={ad.leaf + ad.caption} className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => openReader(issue.id, ad.leaf)}
                  className="flex justify-center rounded-(--ds-radius-card) bg-(--ds-surface) p-4"
                  aria-label={'Open the page with ' + ad.caption}
                >
                  {/* oxlint-disable-next-line nextjs/no-img-element */}
                  <img
                    src={
                      'https://iiif.archive.org/iiif/' +
                      encodeURIComponent(issue.id) +
                      '$' +
                      ad.leaf +
                      '/pct:' +
                      ad.region.join(',') +
                      '/600,/0/default.jpg'
                    }
                    alt=""
                    loading="lazy"
                    className="ds-img h-auto rounded-(--ds-radius-object)"
                    style={adBox((ad.region[2] * issue.a) / ad.region[3])}
                  />
                </button>
                <span className="ds-body text-(--ds-ink)">{ad.caption}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Neighbours" note={run.name + ', ±5 issues'}>
        <ol className="flex items-start gap-3 overflow-x-auto pb-2">
          {neighbours.map((other) => {
            const here = other.id === issue.id;
            return (
              <li
                key={other.id}
                className={
                  'flex w-14 shrink-0 flex-col items-center gap-1 ' +
                  (here ? '' : 'pt-3')
                }
              >
                <Thumb issue={other} className="w-full" />
                <span
                  className={
                    'ds-num ' + (here ? 'text-(--ds-ink)' : 'text-(--ds-muted)')
                  }
                >
                  {monthYear(other).replace(/\d\d(\d\d)$/, '$1')}
                </span>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section title="Source">
        <dl className="flex max-w-[640px] flex-col border-t border-(--ds-rule)">
          {detail?.source === 'isfdb' && (
            <Fact label="Contents">
              <a
                href={
                  detail.isfdbPub
                    ? 'https://www.isfdb.org/cgi-bin/pl.cgi?' + detail.isfdbPub
                    : ISFDB_CREDIT.href
                }
                target="_blank"
                rel="noreferrer"
                className="ds-link underline"
              >
                ISFDB
              </a>
              {' · '}
              <a
                href={ISFDB_CREDIT.license}
                target="_blank"
                rel="noreferrer"
                className="ds-link underline"
              >
                CC BY 4.0
              </a>
            </Fact>
          )}
          <Fact label="Scan">
            <a
              href={iaUrl(issue.id)}
              target="_blank"
              rel="noreferrer"
              className="ds-link break-all underline"
            >
              archive.org/details/{issue.id}
            </a>
          </Fact>
          {(detail?.leaves ?? issue.leaves) && (
            <Fact label="Leaves">
              {detail?.leaves ?? issue.leaves}
              {firstPage
                ? ' · page ' + firstPage[0] + ' is leaf ' + firstPage[1]
                : ''}
            </Fact>
          )}
          {cast.some((p) => p.wikidata) && (
            <Fact label="People">
              <a
                href="https://www.wikidata.org/wiki/Wikidata:Copyright"
                target="_blank"
                rel="noreferrer"
                className="ds-link underline"
              >
                Wikidata · CC0
              </a>
            </Fact>
          )}
        </dl>
      </Section>
    </article>
  );
};
