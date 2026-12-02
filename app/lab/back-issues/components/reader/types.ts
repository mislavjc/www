import type { Issue } from '../../lib/data';

import type { OpenRequest } from './context';
import type { Source } from './source';

export type ReaderProps = {
  request: OpenRequest;
  source: Source;
  onClose: () => void;
};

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
