import type { Issue } from '../../lib/data';

import type { ReaderRequest } from './context';

export type ReaderProps = {
  request: ReaderRequest;
  /** The magazine is back on the issue page's cover: unmount. */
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
