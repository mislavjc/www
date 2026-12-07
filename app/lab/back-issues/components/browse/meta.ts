import {
  findIssue,
  type Issue,
  isReadable,
  MONTHS,
  publicDomainBefore,
  type Run,
  runs,
} from '../../lib/data';
import type { Tier } from '../../lib/model';

export const BASE = '/lab/back-issues';

export const issueHref = (run: Run, issue: Issue) =>
  BASE + '/' + run.slug + '/' + encodeURIComponent(issue.id);

export const monthYear = (issue: Issue) =>
  (MONTHS[issue.m - 1] ?? '') + ' ' + issue.y;

export const MONTH_NAMES =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

/** The rights tier, from the pipeline when it has run, else from the year. */
export const tierOf = (issue: Issue): Tier =>
  (issue as Issue & { t?: Tier }).t ??
  (issue.y < publicDomainBefore ? 'A' : 'D');

/** Tier A with scanned leaves: the paper reader opens it here. */
export const readableHere = (issue: Issue) =>
  tierOf(issue) === 'A' && isReadable(issue);

const owner = new Map(
  runs.flatMap((run) => run.issues.map((issue) => [issue.id, run] as const)),
);

export const runOf = (issue: Issue | string) =>
  owner.get(typeof issue === 'string' ? issue : issue.id)!;

export const lookup = (id: string) => findIssue(id);

export const allIssues = runs.flatMap((run) => run.issues);

export const totals = {
  runs: runs.length,
  issues: allIssues.length,
  from: Math.min(...runs.map((run) => run.from)),
  to: Math.max(...runs.map((run) => run.to)),
  readable: allIssues.filter(readableHere).length,
};

export const fmt = (n: number) => n.toLocaleString('en-US');

export const totalsLine =
  totals.runs +
  ' runs · ' +
  fmt(totals.issues) +
  ' issues · ' +
  totals.from +
  '–' +
  totals.to;
