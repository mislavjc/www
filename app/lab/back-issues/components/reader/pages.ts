import type { Issue } from '../../lib/data';
import type { PagedIssue } from '../../lib/read';

/**
 * How an issue's scanned leaves sit in the paper magazine. Faces count the
 * sides of the sheets in order: face 0 is the cover, face 1 its back, face 2
 * sheet 1's front, and so on; spread N shows faces 2N-1 (left) and 2N (right).
 * Print puts even pages on the left, so when the issue's printed page offset
 * says the first leaf after the cover is an odd page, a blank face goes in
 * behind the cover and every leaf after it moves one face on.
 */

/** leaf - printed page, when the pipeline knows it (scripts/back-issues/reader_pages.py). */
export const pageOffset = (issue: Issue): number | undefined =>
  (issue as PagedIssue).o;

/** 1 when a blank face follows the cover. */
const blank = (issue: Issue) => {
  const offset = pageOffset(issue);
  return offset !== undefined && offset % 2 === 0 ? 1 : 0;
};

export const leafCount = (issue: Issue) => issue.leaves ?? 1;

/** Faces in the magazine, the blank one included. */
export const faceCount = (issue: Issue) => leafCount(issue) + blank(issue);

/** The leaf printed on a face, or null for the blank and past the end. */
export const leafAt = (issue: Issue, face: number) => {
  const shift = blank(issue);
  if (shift && face === 1) return null;
  const leaf = shift && face > 1 ? face - 1 : face;
  return leaf >= 0 && leaf < leafCount(issue) ? leaf : null;
};

export const faceOf = (issue: Issue, leaf: number) =>
  blank(issue) && leaf > 0 ? leaf + 1 : leaf;

/** Leaves on screen after N sheets are turned, left first. */
export const spreadLeaves = (issue: Issue, N: number) =>
  (N === 0 ? [0] : [2 * N - 1, 2 * N])
    .map((face) => leafAt(issue, face))
    .filter((leaf): leaf is number => leaf !== null);

/** The spread (turned count) that shows a leaf. */
export const spreadOf = (issue: Issue, leaf: number) =>
  Math.ceil(faceOf(issue, leaf) / 2);

/** The page number a leaf carries: printed where the offset is known, else the leaf. */
export const pageLabel = (issue: Issue, leaf: number) => {
  if (leaf === 0) return 'Cover';
  const offset = pageOffset(issue);
  if (offset === undefined) return String(leaf);
  const page = leaf - offset;
  return page >= 1 ? String(page) : null;
};

/**
 * "Pages 22–23 of 98" for the spread after N sheets are turned; volumes paged
 * straight through ("Pages 158–159") leave the count off.
 */
export const progressLabel = (issue: Issue, N: number) => {
  const total = leafCount(issue);
  if (N === 0) return 'Cover · ' + total + ' pages';
  const labels = spreadLeaves(issue, N)
    .map((leaf) => pageLabel(issue, leaf))
    .filter((label): label is string => label !== null);
  if (labels.length === 0) return 'Front matter · ' + total + ' pages';
  const offset = pageOffset(issue) ?? 0;
  const of = Math.abs(offset) <= 8 ? ' of ' + total : '';
  if (labels.length === 1) return 'Page ' + labels[0] + of;
  return 'Pages ' + labels[0] + '–' + labels[1] + of;
};

/** A page's name for assistive tech. */
export const pageName = (issue: Issue, leaf: number) => {
  const label = pageLabel(issue, leaf);
  return label === 'Cover'
    ? 'Cover'
    : label
      ? 'Page ' + label
      : 'Front matter, leaf ' + leaf;
};

/** Names for the pages on screen, for assistive tech. */
export const spreadNames = (issue: Issue, N: number) =>
  spreadLeaves(issue, N).map((leaf) => pageName(issue, leaf));

/** The leaf on one side of spread N (-1 left, 1 right), or null for a blank face or none. */
export const sideLeaf = (issue: Issue, N: number, side: -1 | 1) =>
  leafAt(issue, side < 0 ? 2 * N - 1 : 2 * N);

/** "Page 23 of 98" for one page on its own, as the phone shows it. */
export const pageProgress = (issue: Issue, leaf: number) => {
  const total = leafCount(issue);
  const label = pageLabel(issue, leaf);
  if (label === 'Cover') return 'Cover · ' + total + ' pages';
  if (label === null) return 'Front matter · ' + total + ' pages';
  const offset = pageOffset(issue) ?? 0;
  return 'Page ' + label + (Math.abs(offset) <= 8 ? ' of ' + total : '');
};

/** The leaf carrying a printed page number, through the offset where known. */
export const leafOfPage = (issue: Issue, page: number) =>
  Math.min(
    leafCount(issue) - 1,
    Math.max(0, Math.round(page) + (pageOffset(issue) ?? 0)),
  );
