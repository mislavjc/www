import { iaUrl, type Issue, type Run } from '../../lib/data';

export const RIGHTS =
  'In copyright, so covers only. Reading happens on archive.org.';

/**
 * Mono metadata, the rights line and the archive.org link for covers-only
 * issues. Title and date are already set large above, and Close lives in the
 * top bar, so neither repeats here.
 */
export const CoverMeta = ({ run, issue }: { run: Run; issue: Issue }) => (
  <div className="bi-label">
    <dl className="grid grid-cols-[88px_1fr] gap-x-4 gap-y-2">
      <dt className="text-(--bi-muted)">Run</dt>
      <dd>
        {run.from}–{run.to} · {run.place}
      </dd>
      <dt className="text-(--bi-muted)">Identifier</dt>
      <dd className="break-all normal-case">{issue.id}</dd>
    </dl>
    <p className="mt-6 text-pretty text-(--bi-muted)">{RIGHTS}</p>
    <div className="mt-6">
      <a
        className="bi-link underline-offset-[3px] hover:underline"
        href={iaUrl(issue.id)}
        target="_blank"
        rel="noreferrer"
      >
        View on archive.org ↗
      </a>
    </div>
  </div>
);
