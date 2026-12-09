'use client';

import { type ComponentType, useState, useSyncExternalStore } from 'react';
import { preconnect } from 'react-dom';
import { IconArrowLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowLeft';
import Link from 'next/link';

import { coverUrl, placeholder } from '../../lib/cover';
import type { Issue } from '../../lib/data';
import type { IssueDetail } from '../../lib/model';
import {
  iaUrl,
  type IssueContext,
  longDate,
  rightsLine,
  type RunRef,
} from '../../lib/read';
import { BASE, issuePath } from '../issue/paths';
import { openReader, readable } from '../reader/context';
import { useReaderPending, warmReader } from '../reader/host';

import { coverAspect, IssueCover } from './cover';
import { FadeImg } from './fade-img';
import { LoadingLine } from './loading';

type Props = {
  context: IssueContext;
  detail?: IssueDetail | null;
  /** Writer names by person id. */
  names: Record<number, string>;
  mode: 'page' | 'overlay';
  onClose?: () => void;
};

type Embed = { leaf?: number; note?: boolean };
type EmbedDialog = ComponentType<{
  id: string;
  leaf?: number;
  title: string;
  note?: boolean;
  onClose: () => void;
}>;

const loadDialog = () => import('./embed-dialog');

/** The query the wall was searched with, if the issue was opened from it. */
const searched = () => {
  try {
    return (window.sessionStorage.getItem('bi:q') ?? '').trim().toLowerCase();
  } catch {
    return '';
  }
};

const still = () => () => {};

const shortDate = (issue: Issue) =>
  longDate(issue).replace(/^(\w{3})\w*/, '$1');

/**
 * A related cover with its date under it, in the wall's 3:4 well so every
 * caption sits on one baseline; odd scans are contained as on the wall.
 */
const Tile = ({ run, issue }: { run: RunRef; issue: Issue }) => (
  <li className="group/tile flex min-w-0 flex-col gap-1">
    <div className="flex aspect-[3/4] min-h-0 items-end justify-center">
      <Link
        href={issuePath(run, issue)}
        replace
        scroll={false}
        prefetch={false}
        data-bi-thumb={issue.id}
        aria-label={run.name + ', ' + issue.label}
        className={
          'block rounded-(--ds-radius-object) motion-safe:group-hover/tile:-translate-y-0.5 ' +
          (coverAspect(issue) >= 0.75 ? 'w-full' : 'h-full')
        }
        style={{
          aspectRatio: String(coverAspect(issue)),
          backgroundColor: issue.c,
          backgroundImage: issue.th
            ? 'url(' + placeholder(issue.th) + ')'
            : undefined,
          backgroundSize: 'cover',
        }}
      >
        <FadeImg
          src={coverUrl(issue.id, 192)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className={
            'ds-img size-full rounded-(--ds-radius-object) ' +
            (coverAspect(issue) === issue.a ? 'object-cover' : 'object-contain')
          }
        />
      </Link>
    </div>
    <span className="ds-body truncate text-(--ds-muted) tabular-nums">
      {shortDate(issue)}
    </span>
  </li>
);

/**
 * One issue, simply: the cover, its title and one line of facts, Read, the
 * contents (each title opens Read at its page), and the issues around it in
 * its run. Issues with scanned leaves open the paper reader; the few without
 * open archive.org's reader in a dialog. The full route renders it as a
 * page; the modal route wraps it as an overlay.
 */
export const IssueDetailView = ({
  context,
  detail,
  names,
  mode,
  onClose,
}: Props) => {
  const { run, issue, prev, next, around } = context;
  const [failed, setFailed] = useState(false);
  const paper = readable(issue) && !failed;
  const [embed, setEmbed] = useState<Embed | null>(null);
  const [Dialog, setDialog] = useState<EmbedDialog | null>(null);
  const query = useSyncExternalStore(still, searched, () => '');
  if (!paper) preconnect('https://archive.org');
  const contents = detail?.contents ?? [];
  const closeHref = BASE + '?run=' + run.slug;
  const title = run.name + ', ' + longDate(issue);
  const byOf = (entry: (typeof contents)[number]) =>
    entry.writers
      .map((ref) => ref.as ?? names[ref.id])
      .filter(Boolean) as string[];
  const labelOf = (entry: (typeof contents)[number]) =>
    entry.title + (entry.part ? ' (' + entry.part + ')' : '');
  const matches = (entry: (typeof contents)[number]) =>
    query.length > 1 &&
    [labelOf(entry), ...byOf(entry)].some((text) =>
      text.toLowerCase().includes(query),
    );
  const found = contents.filter((entry) => matches(entry)).slice(0, 3);

  const fetchDialog = () => {
    if (!Dialog) void loadDialog().then((mod) => setDialog(() => mod.default));
  };
  const read = (leaf?: number) => {
    if (paper) {
      openReader(run, issue, leaf, () => {
        setFailed(true);
        setEmbed({ leaf, note: true });
        fetchDialog();
      });
      return;
    }
    setEmbed({ leaf });
    fetchDialog();
  };
  const warm = paper ? () => warmReader(issue) : fetchDialog;
  const pending = useReaderPending(issue);

  return (
    <article className="flex flex-col gap-12 px-(--ds-gutter) pb-16">
      <nav
        aria-label="Issue"
        data-bi-stagger
        className="flex items-center gap-6 pt-6"
      >
        <Link
          href={closeHref}
          prefetch={false}
          className="-my-3 flex items-center gap-2 py-3 pointer-coarse:-my-3.5 pointer-coarse:py-3.5"
        >
          <IconArrowLeft aria-hidden className="size-3.5" />
          <span className="ds-body ds-link text-(--ds-ink)">{run.name}</span>
        </Link>
        <span className="flex-1" />
        {prev && (
          <Link
            href={issuePath(run, prev)}
            replace
            scroll={false}
            prefetch={false}
            aria-keyshortcuts="ArrowLeft"
            aria-label={'Previous issue, ' + prev.label}
            className="flex h-10 items-center gap-2 max-md:hidden"
          >
            <span aria-hidden className="ds-body text-(--ds-muted)">
              ←
            </span>
            <span className="ds-body ds-link text-(--ds-ink) tabular-nums">
              {shortDate(prev)}
            </span>
          </Link>
        )}
        {next && (
          <Link
            href={issuePath(run, next)}
            replace
            scroll={false}
            prefetch={false}
            aria-keyshortcuts="ArrowRight"
            aria-label={'Next issue, ' + next.label}
            className="flex h-10 items-center justify-end gap-2 max-md:hidden"
          >
            <span className="ds-body ds-link text-(--ds-ink) tabular-nums">
              {shortDate(next)}
            </span>
            <span aria-hidden className="ds-body text-(--ds-muted)">
              →
            </span>
          </Link>
        )}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-keyshortcuts="Escape"
            className="ds-body ds-link flex h-10 items-center justify-end max-md:h-11 max-md:min-w-11"
          >
            Close
          </button>
        ) : (
          <Link
            href={closeHref}
            prefetch={false}
            aria-keyshortcuts="Escape"
            className="ds-body ds-link flex h-10 items-center justify-end max-md:h-11 max-md:min-w-11"
          >
            Close
          </Link>
        )}
      </nav>

      <div className="grid items-start gap-6 md:grid-cols-[300px_minmax(0,1fr)] md:gap-12">
        <div
          className="relative max-md:w-[min(220px,calc(45svh*var(--bi-a)))]"
          style={{ '--bi-a': coverAspect(issue) } as React.CSSProperties}
        >
          <div
            className={
              'transition-[translate] duration-(--ds-duration-fade) ease-out motion-reduce:transition-none' +
              (pending ? ' delay-150 motion-safe:-translate-y-1' : '')
            }
          >
            <IssueCover
              issue={issue}
              alt={title + ', cover'}
              fromWall={mode === 'overlay'}
            />
          </div>
          <div
            className={
              'absolute inset-x-0 -bottom-4 transition-opacity duration-(--ds-duration-fade) ease-out' +
              (pending ? ' delay-150' : '')
            }
            style={{ opacity: pending ? 1 : 0 }}
          >
            <LoadingLine active={pending} />
          </div>
        </div>

        <div className="flex max-w-[640px] flex-col gap-6">
          <div data-bi-stagger className="flex flex-col gap-2">
            <p className="ds-label text-(--ds-muted)">{run.name}</p>
            <h1 tabIndex={-1} data-bi-heading className="ds-title outline-none">
              {longDate(issue)}
            </h1>
            {detail?.vol && (
              <p className="ds-body text-(--ds-muted) tabular-nums">
                {detail.vol}
              </p>
            )}
          </div>

          <div data-bi-stagger className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => read()}
              aria-busy={pending || undefined}
              onPointerEnter={warm}
              onPointerDown={warm}
              onFocus={warm}
              className="ds-body ds-press inline-flex h-11 items-center rounded-(--ds-radius-object) bg-(--ds-ink) px-6 text-(--ds-paper) hover:bg-[color-mix(in_oklch,var(--ds-ink)_84%,var(--ds-paper))]"
              style={{
                transitionProperty: 'scale, background-color',
                transitionDuration: 'var(--ds-duration-press)',
                transitionTimingFunction: 'ease-out',
              }}
            >
              <span
                className={
                  'transition-opacity duration-(--ds-duration-press) ease-out' +
                  (pending ? ' delay-150' : '')
                }
                style={{ opacity: pending ? 0.6 : 1 }}
              >
                Read
              </span>
            </button>
            <output className="sr-only">
              {pending ? 'Opening the reader…' : ''}
            </output>
            <p className="ds-body text-(--ds-muted)">{rightsLine(issue)}</p>
          </div>

          {found.length > 0 && (
            <div data-bi-stagger className="flex flex-col items-start gap-1">
              <p className="ds-label text-(--ds-muted)">Matches your search</p>
              {found.map((entry, i) => {
                const label = labelOf(entry);
                const by = byOf(entry);
                const text =
                  '“' +
                  label +
                  '”' +
                  (by.length ? ', ' + by.join(' and ') : '');
                return entry.leaf === undefined ? (
                  <p key={i} className="ds-body text-(--ds-ink)">
                    {text}
                    {entry.page ? ', p.' + entry.page : ''}
                  </p>
                ) : (
                  <button
                    key={i}
                    type="button"
                    onClick={() => read(entry.leaf)}
                    onPointerEnter={warm}
                    onPointerDown={warm}
                    onFocus={warm}
                    className="ds-body ds-link bi-hit text-left text-(--ds-ink)"
                  >
                    {text}
                    {entry.page ? ', p.' + entry.page : ''} →
                  </button>
                );
              })}
            </div>
          )}

          <a
            data-bi-stagger
            href={iaUrl(issue.id)}
            target="_blank"
            rel="noreferrer"
            className="ds-body ds-link bi-hit self-start text-(--ds-muted)"
          >
            Open on archive.org ↗
          </a>
        </div>
      </div>

      {contents.length > 0 && (
        <section data-bi-stagger className="flex flex-col gap-4">
          <h2 className="ds-label text-(--ds-ink)">Contents</h2>
          <ol className="border-t border-(--ds-rule)">
            {contents.map((entry, i) => {
              const by = byOf(entry);
              const label = labelOf(entry);
              const hit = matches(entry);
              return (
                <li
                  key={i}
                  data-bi-hit={hit || undefined}
                  className={
                    'group/row relative isolate flex items-baseline gap-4 border-b border-(--ds-rule) py-2 max-md:py-3' +
                    (hit ? ' -mx-2 bg-(--ds-surface) px-2' : '')
                  }
                >
                  <span className="ds-num w-8 shrink-0 text-right text-(--ds-muted)">
                    {entry.page}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-baseline md:gap-6">
                    <span className="ds-body min-w-0 md:w-1/2 md:shrink-0">
                      {entry.leaf === undefined ? (
                        label
                      ) : (
                        <button
                          type="button"
                          onClick={() => read(entry.leaf)}
                          onPointerEnter={warm}
                          onPointerDown={warm}
                          onFocus={warm}
                          aria-label={
                            'Read “' +
                            label +
                            '”' +
                            (entry.page ? ', page ' + entry.page : '')
                          }
                          className="text-left text-(--ds-ink) underline decoration-(--ds-rule) underline-offset-4 group-hover/row:decoration-(--ds-ink) after:absolute after:inset-0 after:content-[''] hover:decoration-(--ds-ink)"
                        >
                          {label}
                        </button>
                      )}
                    </span>
                    {by.length > 0 && (
                      <span className="ds-body min-w-0 text-(--ds-muted) md:flex-1">
                        {by.map((name, j) => (
                          <span key={name + j}>
                            {j > 0 && (j === by.length - 1 ? ' and ' : ', ')}
                            <Link
                              href={BASE + '?q=' + encodeURIComponent(name)}
                              prefetch={false}
                              data-bi-person
                              className="ds-link relative z-1 py-1 pointer-coarse:py-2.5"
                            >
                              {name}
                            </Link>
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                  {entry.leaf !== undefined && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      onClick={() => read(entry.leaf)}
                      onPointerEnter={warm}
                      onPointerDown={warm}
                      className="ds-body w-28 shrink-0 text-right text-(--ds-muted) tabular-nums group-hover/row:text-(--ds-ink) max-md:hidden"
                    >
                      Read{entry.page ? ' p.' + entry.page : ''} →
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {around.length > 0 && (
        <section data-bi-stagger className="flex flex-col gap-4">
          <h2 className="ds-label text-(--ds-ink)">More from {run.name}</h2>
          <ul className="grid grid-cols-3 gap-x-3 gap-y-4 md:grid-cols-6 md:max-w-[640px]">
            {around.map((other) => (
              <Tile key={other.id} run={run} issue={other} />
            ))}
          </ul>
        </section>
      )}

      {embed && Dialog && (
        <Dialog
          id={issue.id}
          leaf={embed.leaf}
          note={embed.note}
          title={title}
          onClose={() => setEmbed(null)}
        />
      )}
    </article>
  );
};
