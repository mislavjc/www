'use client';

import { runs } from '../../lib/data';
import { Cover } from '../cover';
import { useOpenIssue } from '../reader/context';

export const WallBrowse = () => {
  const open = useOpenIssue();
  const picks = runs.flatMap((run) =>
    run.issues
      .filter((_, i) => i % Math.ceil(run.issues.length / 6) === 0)
      .map((issue) => ({ run, issue })),
  );
  return (
    <section id="browse" className="px-6 py-24 md:px-12">
      <div className="bi-mono mb-8 flex justify-between">
        <span>Front of the rack</span>
        <span className="text-neutral-400">{picks.length} covers</span>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {picks.map(({ run, issue }) => (
          <button
            key={issue.id}
            type="button"
            className="shrink-0"
            onClick={(event) =>
              open({
                run,
                issue,
                from: event.currentTarget.getBoundingClientRect(),
                source: 'cover',
              })
            }
          >
            <Cover issue={issue} width={384} className="h-[52vh] w-auto" />
            <div className="bi-mono mt-3 flex justify-between gap-6 text-left">
              <span>{run.name}</span>
              <span className="text-neutral-400">{issue.label}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
