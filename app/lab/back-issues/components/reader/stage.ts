import type { Issue } from '../../lib/data';

import { faceCount } from './pages';

export type ReaderLayout = {
  /** Size of one page (or the cover) in the reading pose, CSS px. */
  w: number;
  h: number;
  /** Thickness of the closed magazine, CSS px. */
  thick: number;
  /** Sheets: physical leaves, two printed pages each. */
  sheets: number;
  /** Where the spine sits in the reading pose. */
  cx: number;
  cy: number;
};

/**
 * The reader's chrome, CSS px: the label row above the spread, and the
 * progress row below it. The spread takes the rest.
 */
export const CHROME = {
  top: 48,
  progressGap: 12,
  progress: 48,
} as const;

export const sheetsOf = (issue: Issue) => Math.ceil(faceCount(issue) / 2);

export const readerLayout = (
  W: number,
  H: number,
  issue: Issue,
): ReaderLayout => {
  const aspect = issue.pageAspect ?? issue.a;
  const room = H - CHROME.top - CHROME.progressGap - CHROME.progress;
  const h = Math.round(Math.min(room, (W * 0.92) / 2 / aspect, 1000));
  const w = Math.round(h * aspect);
  const sheets = sheetsOf(issue);
  const top = CHROME.top + (room - h) / 2;
  return {
    w,
    h,
    thick: Math.round(w * 0.014 + sheets * 0.08),
    sheets,
    cx: W / 2,
    cy: top + h / 2,
  };
};
