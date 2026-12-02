'use client';

import Link from 'next/link';

import { atlasStyle } from '../../lib/atlas';
import { isReadable, runs } from '../../lib/data';

export const RunsIndex = () => (
  <section id="runs" className="px-6 pb-24 md:px-12 md:pb-32">
    <div className="bi-mono flex justify-between border-b border-neutral-200 pb-3">
      <span>All runs</span>
      <span className="text-neutral-400">{runs.length} titles</span>
    </div>
    <ul>
      {runs.map((run, i) => {
        const readable = run.issues.filter(isReadable).length;
        return (
          <li key={run.slug} className="border-b border-neutral-200">
            <Link
              href={'/lab/back-issues/' + run.slug}
              className="group grid grid-cols-[1fr_auto] items-end gap-x-6 gap-y-4 py-6 md:grid-cols-[3ch_1fr_minmax(0,46%)] md:py-8"
            >
              <span className="bi-mono hidden self-start pt-2 text-neutral-400 md:block">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="flex flex-col gap-2">
                <span className="text-[clamp(32px,4.4vw,64px)] font-semibold leading-[0.95] tracking-[-0.045em] decoration-1 underline-offset-[6px] group-hover:underline">
                  {run.name}
                </span>
                <span className="bi-mono text-neutral-400">
                  {run.from}–{run.to} · {run.issues.length} issues · {run.place}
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
                    style={atlasStyle(run, index, 80, 4, 0.3)}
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
