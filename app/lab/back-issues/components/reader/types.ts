import type { Issue } from '../../lib/data';

import type { ReaderRequest } from './context';

export type ReaderProps = {
  request: ReaderRequest;
  /** The magazine is back on the issue page's cover: unmount. */
  onClose: () => void;
};

/** Leaves on screen after N sheets are turned, as the reader pairs them. */
export const spreadLeaves = (N: number, leaves: number) =>
  [2 * N - 1, 2 * N].filter((leaf) => leaf >= 0 && leaf < leaves);

/** The spread (turned count) that shows a leaf. */
export const spreadOf = (leaf: number) => Math.ceil(leaf / 2);

const MONTHS_LONG =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export const longDate = (issue: Issue) =>
  issue.m >= 1 && issue.m <= 12
    ? MONTHS_LONG[issue.m - 1] + ' ' + issue.y
    : issue.label;

/** "Pages 12–13 of 194" for the spread after N leaves are turned. */
/** The printed pages open at spread N, the cover being page 1. */
export const spreadPages = (N: number, leaves: number) =>
  N === 0 ? [1] : [2 * N, 2 * N + 1].filter((page) => page <= leaves);

export const progressLabel = (N: number, leaves: number) => {
  if (N === 0) return 'Cover · ' + leaves + ' pages';
  const left = 2 * N;
  const right = 2 * N + 1;
  const hasLeft = left <= leaves;
  const hasRight = right <= leaves;
  if (hasLeft && hasRight)
    return 'Pages ' + left + '–' + right + ' of ' + leaves;
  return 'Page ' + (hasLeft ? left : right) + ' of ' + leaves;
};
