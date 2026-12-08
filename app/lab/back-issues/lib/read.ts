import type { Issue, Run } from './data';

/** Everything the issue page shows beyond the issue: the way to read it and what sits around it. */

export const MONTH_NAMES =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export const longDate = (issue: Issue) =>
  (MONTH_NAMES[issue.m - 1] ?? '') + ' ' + issue.y;

/** archive.org's BookReader, embeddable, at a leaf when one is given. */
export const embedUrl = (id: string, leaf?: number) =>
  'https://archive.org/embed/' +
  encodeURIComponent(id) +
  (leaf === undefined ? '' : '/page/n' + leaf);

/** The one rights line under Read. */
export const rightsLine = (issue: Issue) =>
  issue.t === 'A' ? 'Public domain' : 'Pages served by the Internet Archive';

/** The three issues before and the three after this one in its run. */
export const related = (run: Run, issue: Issue) => {
  const index = run.issues.findIndex((item) => item.id === issue.id);
  return {
    prev: run.issues[index - 1],
    next: run.issues[index + 1],
    around: [
      ...run.issues.slice(Math.max(0, index - 3), index),
      ...run.issues.slice(index + 1, index + 4),
    ],
  };
};
