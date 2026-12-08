import { isReadable, type Issue, type Run, runs } from '../../lib/data';
import type { Tier } from '../../lib/model';

/** Shared with the issue page, which still imports these from here. */
export const BASE = '/lab/back-issues';

export const issueHref = (run: Run, issue: Issue) =>
  BASE + '/' + run.slug + '/' + encodeURIComponent(issue.id);

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export const monthYear = (issue: Issue) =>
  (MONTHS[issue.m - 1] ?? '') + ' ' + issue.y;

export const MONTH_NAMES =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

/** The rights tier (WWW-34). */
export const tierOf = (issue: Issue): Tier => issue.t;

/** Tier A with scanned leaves: the paper reader opens it here. */
export const readableHere = (issue: Issue) => isReadable(issue);

const owner = new Map(
  runs.flatMap((run) => run.issues.map((issue) => [issue.id, run] as const)),
);

export const runOf = (issue: Issue | string) =>
  owner.get(typeof issue === 'string' ? issue : issue.id)!;
