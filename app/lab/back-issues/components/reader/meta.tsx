import { iaUrl, type Issue, type Run } from '../../lib/data';

import { longDate } from './types';

export const RIGHTS =
  'In copyright, so covers only. Reading happens on archive.org.';

/** Mono metadata, the rights line and the two text links for covers-only issues. */
export const CoverMeta = ({
  run,
  issue,
  onClose,
}: {
  run: Run;
  issue: Issue;
  onClose: () => void;
}) => (
  <div className="bi-mono">
    <dl className="grid grid-cols-[88px_1fr] gap-x-4 gap-y-1.5">
      <dt className="text-neutral-500">Title</dt>
      <dd>{run.name}</dd>
      <dt className="text-neutral-500">Issue</dt>
      <dd>{longDate(issue)}</dd>
      <dt className="text-neutral-500">Run</dt>
      <dd>
        {run.from}–{run.to} · {run.place}
      </dd>
      <dt className="text-neutral-500">Identifier</dt>
      <dd className="break-all normal-case">{issue.id}</dd>
    </dl>
    <p className="mt-6 text-neutral-500">{RIGHTS}</p>
    <div className="mt-6 flex gap-6">
      <a
        className="bi-link underline-offset-[3px] hover:underline"
        href={iaUrl(issue.id)}
        target="_blank"
        rel="noreferrer"
      >
        View on archive.org ↗
      </a>
      <button type="button" className="bi-link uppercase" onClick={onClose}>
        Close
      </button>
    </div>
  </div>
);
