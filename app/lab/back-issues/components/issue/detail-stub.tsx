'use client';

/**
 * Stand-in for pages' IssueDetailView (components/issue-page/view.tsx) with
 * the same props and the same motion hooks, so the Morph and the reader can
 * be built before it lands. Replaced by the real view at integration.
 */
import { useState } from 'react';
import Link from 'next/link';

import { coverUrl, type Issue, type Run } from '../../lib/data';
import type { IssueDetail } from '../../lib/model';
import useReader from '../reader/context';

import { issuePath } from './paths';

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export type IssueDetailViewProps = {
  run: Run;
  issue: Issue;
  detail?: IssueDetail | null;
  people?: unknown;
  mode: 'page' | 'overlay';
  onClose?: () => void;
};

export const IssueDetailView = ({
  run,
  issue,
  detail,
  mode,
  onClose,
}: IssueDetailViewProps) => {
  const { openReader, readable } = useReader();
  const [hi, setHi] = useState(false);
  const index = run.issues.findIndex((item) => item.id === issue.id);
  const neighbours = run.issues.slice(
    Math.max(0, index - 6),
    Math.min(run.issues.length, index + 7),
  );
  const date =
    issue.m >= 1 && issue.m <= 12
      ? MONTHS[issue.m - 1] + ' ' + issue.y
      : issue.label;
  return (
    <div className="min-h-dvh bg-(--ds-paper) px-(--ds-gutter) pb-24">
      <header
        data-bi-stagger
        className="ds-label flex items-center justify-between py-4"
      >
        <span>
          <Link href="/lab/back-issues" className="ds-link">
            Back Issues
          </Link>
          {' / '}
          <Link href={'/lab/back-issues/' + run.slug} className="ds-link">
            {run.name}
          </Link>
        </span>
        <button type="button" className="ds-link ds-label" onClick={onClose}>
          Close {mode === 'overlay' ? 'Esc' : ''}
        </button>
      </header>
      <div className="grid gap-12 pt-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div
          data-bi-cover
          className="relative w-full overflow-hidden"
          style={{ aspectRatio: issue.a, backgroundColor: issue.c }}
        >
          {/* oxlint-disable-next-line nextjs/no-img-element */}
          <img
            src={coverUrl(issue.id, hi ? 600 : 384)}
            alt={run.name + ', ' + date}
            draggable={false}
            className="absolute inset-0 h-full w-full"
            onLoad={() => {
              if (hi) return;
              const image = new Image();
              image.src = coverUrl(issue.id, 600);
              image.decode().then(
                () => setHi(true),
                () => {},
              );
            }}
          />
        </div>
        <div className="flex flex-col gap-4">
          <p data-bi-stagger className="ds-label text-(--ds-muted)">
            {run.name} · {run.place}
          </p>
          <h1
            data-bi-heading
            data-bi-stagger
            tabIndex={-1}
            className="ds-display outline-none"
          >
            {date}
          </h1>
          <p data-bi-stagger className="ds-body max-w-(--ds-measure)">
            {detail?.description ??
              (detail?.contents.length ?? 0) + ' entries in this issue.'}
          </p>
          {readable(issue) ? (
            <p data-bi-stagger>
              <button
                type="button"
                className="ds-title ds-link"
                onClick={() => openReader(issue.id)}
              >
                Read the issue →
              </button>
            </p>
          ) : (
            <p data-bi-stagger>
              <a
                className="ds-label ds-link"
                href={'https://archive.org/details/' + issue.id}
                target="_blank"
                rel="noreferrer"
              >
                Open on archive.org ↗
              </a>
            </p>
          )}
          <div data-bi-stagger className="ds-label flex gap-6">
            <button
              type="button"
              className="ds-link"
              onClick={() => readable(issue) && openReader(issue.id, 9)}
            >
              Contents row (leaf 9)
            </button>
          </div>
        </div>
      </div>
      <nav
        data-bi-stagger
        aria-label="Neighbours"
        className="mt-24 flex gap-2 overflow-x-auto"
      >
        {neighbours.map((item) => (
          <Link
            key={item.id}
            href={issuePath(run, item)}
            data-bi-thumb={item.id}
            aria-current={item.id === issue.id ? 'true' : undefined}
            className="block w-16 shrink-0"
            scroll={false}
          >
            {/* oxlint-disable-next-line nextjs/no-img-element */}
            <img
              src={coverUrl(item.id, 96)}
              alt={item.label}
              className="w-full"
              style={{ aspectRatio: item.a }}
            />
          </Link>
        ))}
      </nav>
    </div>
  );
};
