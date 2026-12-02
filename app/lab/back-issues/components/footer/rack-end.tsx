'use client';

import { useSyncExternalStore } from 'react';

import data from '../../data/runs.json';
import { type Issue, MONTHS, type Run, runs } from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

const monthIndex = (date: Date) => date.getFullYear() * 12 + date.getMonth();
const generated = monthIndex(new Date(data.generated));

const nearest = (target: number) => {
  let best: { run: Run; issue: Issue; off: number } | null = null;
  for (const run of runs)
    for (const issue of run.issues) {
      const off = Math.abs(issue.y * 12 + issue.m - 1 - target);
      if (!best || off < best.off) best = { run, issue, off };
    }
  return best!;
};

const subscribe = () => () => {};

export const RackEndFooter = () => {
  const open = useOpenIssue();
  const now = useSyncExternalStore(
    subscribe,
    () => monthIndex(new Date()),
    () => generated,
  );
  const target = now - 40 * 12;
  const hook = nearest(target);
  const targetLabel = MONTHS[target % 12] + ' ' + Math.floor(target / 12);

  return (
    <footer className="mt-32 px-6 pb-10 md:px-12">
      <div className="bi-mono mb-6 flex justify-between">
        <span>Back of the rack</span>
        <span className="text-neutral-400">The last issue of every run</span>
      </div>
      <div className="grid grid-cols-3 items-end gap-x-4 gap-y-8 rounded-[14px] bg-[#F3F3F3] p-5 md:p-10 lg:grid-cols-6 lg:gap-x-8">
        {runs.map((run) => {
          const issue = run.issues[run.issues.length - 1];
          return (
            <button
              key={run.slug}
              type="button"
              className="group text-left"
              onClick={(event) =>
                open({
                  run,
                  issue,
                  from: event.currentTarget
                    .querySelector('img')!
                    .getBoundingClientRect(),
                  source: 'cover',
                })
              }
            >
              <Cover
                issue={issue}
                width={192}
                className="w-full shadow-[0_16px_30px_-16px_rgba(0,0,0,0.45)] transition-transform duration-500 ease-out group-hover:-translate-y-1 motion-reduce:transition-none"
              />
              <div className="bi-mono mt-3 leading-snug">
                <span className="text-neutral-400">End of run</span>
                <br />
                {run.name}
                <br />
                {issue.label}
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-24 grid items-end gap-10 md:grid-cols-[1fr_auto]">
        <div>
          <p className="bi-mono mb-6 text-neutral-400">
            {hook.off === 0
              ? targetLabel + ' · on the rack exactly'
              : 'Nearest to ' + targetLabel + ' · ' + hook.off + ' months off'}
          </p>
          <h2 className="bi-display text-[clamp(48px,8vw,140px)]">
            Forty years ago
            <br />
            this month.
          </h2>
          <p className="bi-mono mt-8">
            {hook.run.name} · {hook.issue.label}
          </p>
        </div>
        <button
          type="button"
          className="group w-[min(320px,70vw)] justify-self-start md:justify-self-end"
          onClick={(event) =>
            open({
              run: hook.run,
              issue: hook.issue,
              from: event.currentTarget.getBoundingClientRect(),
              source: 'cover',
            })
          }
        >
          <Cover
            issue={hook.issue}
            width={384}
            className="w-full shadow-[0_30px_60px_-30px_rgba(0,0,0,0.5)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5 motion-reduce:transition-none"
          />
        </button>
      </div>
      <div className="bi-mono mt-24 flex flex-wrap justify-between gap-4 border-t border-neutral-200 pt-6 text-neutral-500">
        <span>Back Issues</span>
        <a
          className="bi-link"
          href="https://archive.org/details/magazine_rack"
          target="_blank"
          rel="noreferrer"
        >
          Scans: Internet Archive ↗
        </a>
      </div>
    </footer>
  );
};
