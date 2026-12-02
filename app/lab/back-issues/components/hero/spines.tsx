'use client';

import { atlasStyle } from '../../lib/atlas';
import { getRun } from '../../lib/data';
import { Letters } from '../letters';
import { useOpenIssue } from '../reader/context';

export const SpinesHero = () => {
  const run = getRun('arts-architecture')!;
  const open = useOpenIssue();
  const height = 560;
  return (
    <section className="pt-16 md:pt-24">
      <div className="flex items-end justify-between px-6 md:px-12">
        <h1 className="bi-display text-[clamp(64px,12vw,200px)]">
          <Letters text="Every issue," />
          <br />
          <Letters text="in order." delay={260} />
        </h1>
        <dl className="bi-mono hidden grid-cols-[auto_auto] gap-x-4 gap-y-1 md:grid">
          <dt className="text-neutral-400">Run</dt>
          <dd>{run.name}</dd>
          <dt className="text-neutral-400">Issues</dt>
          <dd>{run.issues.length}</dd>
          <dt className="text-neutral-400">Years</dt>
          <dd>
            {run.from}–{run.to}
          </dd>
        </dl>
      </div>
      <div className="mt-12 flex w-full overflow-hidden" style={{ height }}>
        {run.issues.map((issue, index) => (
          <button
            key={issue.id}
            type="button"
            title={issue.label}
            aria-label={run.name + ', ' + issue.label}
            className="h-full min-w-0 flex-1 transition-[flex-grow] duration-500 ease-out hover:grow-[14]"
            style={atlasStyle(run, index, height, undefined, 0.35)}
            onClick={(event) =>
              open({
                run,
                issue,
                from: event.currentTarget.getBoundingClientRect(),
                source: 'spine',
              })
            }
          />
        ))}
      </div>
    </section>
  );
};
