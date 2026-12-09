import type { Issue } from '../../lib/data';
import type { RunRef } from '../../lib/read';

export const BASE = '/lab/back-issues';

export const issuePath = (run: RunRef, issue: Pick<Issue, 'id'>) =>
  BASE + '/' + run.slug + '/' + encodeURIComponent(issue.id);

/** The run slug and issue id an issue URL names, or null for any other path. */
export const parseIssuePath = (pathname: string) => {
  const match = pathname.match(/^\/lab\/back-issues\/([^/]+)\/([^/]+)\/?$/);
  if (!match || match[1] === 'people') return null;
  return { slug: match[1], id: decodeURIComponent(match[2]) };
};
