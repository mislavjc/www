import type { Issue, Run } from './data';

/**
 * Everything the issue page and the reader need beyond the issue itself,
 * with no run data: client code imports this, never lib/data.
 */

/**
 * An issue as the reader gets it: leaves and page aspect from archive.org's
 * IIIF manifest (data/reader-pages.json), and `o`, leaf minus printed page,
 * where the pipeline knows it. No leaves: archive.org's embed reads it.
 */
export type PagedIssue = Issue & { o?: number };

/** A run as the issue page and the reader name it. */
export type RunRef = { slug: string; name: string };

/** One issue with what sits around it in its run, resolved on the server. */
export type IssueContext = {
  run: RunRef;
  issue: PagedIssue;
  prev?: Issue;
  next?: Issue;
  /** The three issues before and the three after this one. */
  around: Issue[];
};

export const MONTH_NAMES =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export const longDate = (issue: Issue) =>
  (MONTH_NAMES[issue.m - 1] ?? '') + ' ' + issue.y;

export const iaUrl = (id: string) => 'https://archive.org/details/' + id;

/** One scanned leaf through archive.org's IIIF image server. */
export const pageUrl = (id: string, leaf: number, w = 800) =>
  'https://iiif.archive.org/iiif/' +
  encodeURIComponent(id) +
  '$' +
  leaf +
  '/full/' +
  w +
  ',/0/default.jpg';

/** Its pages stream from IIIF: the paper reader opens it. */
export const isReadable = (issue: Issue) => Boolean(issue.leaves);

/** archive.org's BookReader, embeddable, at a leaf (the cover by default). */
/**
 * IA's own reader. Without a leaf it opens where the scan's own metadata says
 * the magazine starts (the cover); n0 is sometimes a scanning target or a
 * crate label.
 */
export const embedUrl = (id: string, leaf?: number) =>
  'https://archive.org/embed/' +
  encodeURIComponent(id) +
  (leaf === undefined ? '' : '/page/n' + leaf);

/** The one rights line under Read. */
export const rightsLine = (issue: Issue) =>
  issue.t === 'A'
    ? 'Public domain'
    : 'Pages streamed from the Internet Archive';

/** Server side: an issue and its neighbours, ready to hand to the client. */
export const issueContext = (
  run: Run,
  issue: Issue,
  pages?: readonly [number, number, number | null],
): IssueContext => {
  const index = run.issues.findIndex((item) => item.id === issue.id);
  return {
    run: { slug: run.slug, name: run.name },
    issue: {
      ...issue,
      leaves: pages?.[0],
      pageAspect: pages?.[1],
      ...(pages?.[2] == null ? {} : { o: pages[2] }),
    },
    prev: run.issues[index - 1],
    next: run.issues[index + 1],
    around: [
      ...run.issues.slice(Math.max(0, index - 3), index),
      ...run.issues.slice(index + 1, index + 4),
    ],
  };
};
