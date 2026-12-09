import data from '../data/runs.json';

import type { IssueExtra } from './model';

export type Issue = IssueExtra & {
  id: string;
  y: number;
  m: number;
  label: string;
  c: string;
  s: string;
  p: string;
  a: number;
  /** ThumbHash of the cover, base64; placeholder() in lib/cover turns it into a blur. */
  th?: string;
  leaves?: number;
  pageAspect?: number;
};

export type Run = {
  slug: string;
  name: string;
  place: string;
  collection: string;
  from: number;
  to: number;
  items: number;
  issues: Issue[];
};

export const runs = data.runs as Run[];
/** Attribution for ISFDB-derived contents and credits. */
export const ISFDB_CREDIT = {
  text: 'Contents and credits: ISFDB, CC BY 4.0',
  href: 'https://www.isfdb.org/',
  license: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

export const getRun = (slug: string) => runs.find((run) => run.slug === slug);

export const findIssue = (id: string) => {
  for (const run of runs) {
    const issue = run.issues.find((i) => i.id === id);
    if (issue) return { run, issue };
  }
  return undefined;
};

export const issueCount = runs.reduce((n, run) => n + run.issues.length, 0);

export const isReadable = (issue: Issue) =>
  issue.t === 'A' && Boolean(issue.leaves);

export { coverUrl, coverWidths, type CoverWidth } from './cover';

export const pageUrl = (id: string, leaf: number, w = 800) =>
  'https://iiif.archive.org/iiif/' +
  encodeURIComponent(id) +
  '$' +
  leaf +
  '/full/' +
  w +
  ',/0/default.jpg';

export const iaUrl = (id: string) => 'https://archive.org/details/' + id;

export const ATLAS = { cols: 32, cellW: 64, cellH: 88 } as const;
