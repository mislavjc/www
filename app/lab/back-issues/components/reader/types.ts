import type { Issue } from '../../lib/data';

import type { OpenRequest } from './context';
import type { Flight } from './handoff';
import type { Source } from './source';

export type ReaderProps = {
  request: OpenRequest;
  source: Source;
  onClose: () => void;
  /** Swap to another issue without leaving the reader. */
  onSwitch: (request: OpenRequest) => void;
  /** The issue page's cover, which the 3D reader takes over from and returns to. */
  flight?: Flight;
};

/** Leaves on screen after N sheets are turned, as the 3D reader pairs them. */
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
