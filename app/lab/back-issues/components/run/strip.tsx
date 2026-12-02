'use client';

import { atlasStyle } from '../../lib/atlas';
import type { Run } from '../../lib/data';
import { useOpenIssue } from '../reader/context';

export const StripRun = ({ run }: { run: Run }) => {
  const open = useOpenIssue();
  const height = 220;
  return (
    <section className="px-6 py-16 md:px-12">
      <h1 className="bi-display text-[clamp(56px,10vw,160px)]">{run.name}</h1>
      <div className="mt-16 flex w-full" style={{ height }}>
        {run.issues.map((issue, index) => (
          <button
            key={issue.id}
            type="button"
            title={issue.label}
            aria-label={run.name + ', ' + issue.label}
            className="h-full min-w-0 flex-1"
            style={atlasStyle(run, index, height, undefined, 0.3)}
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
