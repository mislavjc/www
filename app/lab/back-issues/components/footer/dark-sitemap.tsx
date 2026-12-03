'use client';

import Link from 'next/link';

import data from '../../data/runs.json';
import {
  isReadable,
  issueCount,
  publicDomainBefore,
  runs,
} from '../../lib/data';
import { SpineCanvas } from '../hero/spine-canvas';
import { chronological, span } from '../hero/util';
import { DARK, DARK_INK, DARK_LABEL } from '../hero/v5';
import { useQuery } from '../run/header';

const IA = 'https://archive.org/details/';
const everyIssue = chronological.map((entry) => entry.issue);
const readable = runs.flatMap((run) => run.issues.filter(isReadable)).length;

const Column = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <div>
    <h3 className="bi-mono mb-4" style={{ color: DARK_LABEL }}>
      {title}
    </h3>
    <div className="bi-mono flex flex-col gap-2 normal-case">{children}</div>
  </div>
);

export const SitemapFooter = () => {
  const query = useQuery();
  return (
    <footer className="mt-32">
      <div className="h-3">
        <SpineCanvas issues={everyIssue} />
      </div>
      <div style={{ background: DARK, color: DARK_INK }}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 px-6 pt-14 pb-16 md:grid-cols-4 md:px-12 md:pt-20 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link
              href={'/lab/back-issues' + query}
              className="text-[clamp(40px,4.4vw,64px)] font-medium leading-[0.93] tracking-[-0.055em]"
            >
              Back Issues
            </Link>
            <p
              className="bi-mono mt-5 max-w-[34ch]"
              style={{ color: DARK_LABEL }}
            >
              {issueCount.toLocaleString('en-US')} scanned issues in{' '}
              {runs.length} runs, {span.from} to {span.to}. The strip above is
              every one of them, in date order.
            </p>
          </div>
          <Column title="Runs">
            {runs.map((run) => (
              <Link
                key={run.slug}
                href={'/lab/back-issues/' + run.slug + query}
                className="bi-link flex justify-between gap-3"
              >
                <span className="truncate">{run.name}</span>
                <span
                  className="shrink-0 tabular-nums"
                  style={{ color: DARK_LABEL }}
                >
                  {String(run.from).slice(2)}–{String(run.to).slice(2)}
                </span>
              </Link>
            ))}
          </Column>
          <Column title="Index">
            <Link href={'/lab/back-issues' + query} className="bi-link">
              Home
            </Link>
            <Link href="/lab/back-issues#browse" className="bi-link">
              Browse
            </Link>
            <Link href="/lab/back-issues#runs" className="bi-link">
              All runs
            </Link>
            <span style={{ color: DARK_LABEL }}>
              {readable} readable here, before {publicDomainBefore}
            </span>
          </Column>
          <Column title="Archive">
            <a
              className="bi-link"
              href={IA + 'magazine_rack'}
              target="_blank"
              rel="noreferrer"
            >
              Magazine Rack ↗
            </a>
            {[...new Set(runs.map((run) => run.collection))].map((c) => (
              <a
                key={c}
                className="bi-link"
                href={IA + c}
                target="_blank"
                rel="noreferrer"
              >
                {c} ↗
              </a>
            ))}
          </Column>
          <Column title="Colophon">
            <span>Geist, Geist Mono</span>
            <span style={{ color: DARK_LABEL }}>SIL Open Font License 1.1</span>
            <span>Indexed {data.generated}</span>
            <a
              className="bi-link"
              href={IA.replace('details/', 'donate')}
              target="_blank"
              rel="noreferrer"
            >
              Support the Archive ↗
            </a>
          </Column>
        </div>
        <div
          className="bi-mono flex justify-between gap-4 border-t px-6 py-6 md:px-12"
          style={{ borderColor: '#1F1F1F', color: DARK_LABEL }}
        >
          <span>A lab prototype · mislavjc.com</span>
          <span className="tabular-nums">
            {span.from}–{span.to}
          </span>
        </div>
      </div>
    </footer>
  );
};
