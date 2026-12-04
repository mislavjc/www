import { getRun, type Issue, type Run } from '../../lib/data';

export const BASE = '/lab/back-issues';

export const issuePath = (run: Run, issue: Issue) =>
  BASE + '/' + run.slug + '/' + encodeURIComponent(issue.id);

/** The run and issue an issue URL names, or null for any other path. */
export const parseIssuePath = (pathname: string) => {
  const match = pathname.match(/^\/lab\/back-issues\/([^/]+)\/([^/]+)\/?$/);
  if (!match) return null;
  const run = getRun(match[1]);
  const id = decodeURIComponent(match[2]);
  const issue = run?.issues.find((item) => item.id === id);
  return run && issue ? { run, issue } : null;
};
