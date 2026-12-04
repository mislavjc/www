'use client';

import { useRef } from 'react';

import { atlasFor, atlasStyle } from '../../lib/atlas';
import { isReadable, runs } from '../../lib/data';
import { useNearDecoded } from '../hero/util';
import { LabLink as Link } from '../lab-link';

export const RunsIndex = () => {
  const section = useRef<HTMLElement>(null);
  const near = useNearDecoded(
    section,
    runs.map((run) => atlasFor(run, 80)),
  );
  return (
    <section ref={section} id="runs" className="px-6 pb-24 md:px-12 md:pb-32">
      <div className="bi-label flex justify-between border-b border-(--bi-rule) pb-3">
        <span>All runs</span>
        <span className="text-(--bi-muted)">{runs.length} titles</span>
      </div>
      <ul>
        {runs.map((run, i) => {
          const readable = run.issues.filter(isReadable).length;
          return (
            <li key={run.slug} className="border-b border-(--bi-rule)">
              <Link
                href={'/lab/back-issues/' + run.slug}
                className="group grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-4 py-6 md:grid-cols-[3ch_1fr_minmax(0,46%)] md:py-8"
              >
                <span className="bi-label hidden self-start pt-2 text-(--bi-muted) md:block">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex flex-col gap-2">
                  <span className="bi-title decoration-1 underline-offset-[6px] group-hover:underline">
                    {run.name}
                  </span>
                  <span className="bi-label text-(--bi-muted)">
                    {run.from}–{run.to} · {run.issues.length} issues ·{' '}
                    {run.place}
                    {readable ? ' · ' + readable + ' readable here' : ''}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="col-span-2 flex h-14 overflow-hidden md:col-span-1 md:h-20"
                >
                  {run.issues.map((issue, index) => (
                    <span
                      key={issue.id}
                      className="h-full min-w-0 flex-1"
                      style={
                        near
                          ? atlasStyle(run, index, 80, 4, 0.3)
                          : { backgroundColor: issue.s }
                      }
                    />
                  ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
