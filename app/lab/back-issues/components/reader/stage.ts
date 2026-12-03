import { isReadable, type Issue } from '../../lib/data';
import { displaySize, titleSize } from '../../tokens';

export type ReaderLayout = {
  readable: boolean;
  /** Landed size of one page (or the cover), CSS px. */
  w: number;
  h: number;
  /** Thickness of the closed magazine, CSS px. */
  thick: number;
  /** Sheets: physical leaves, two printed pages each. */
  sheets: number;
  /** Where the spine sits once the magazine is open (readable) or the cover centre. */
  cx: number;
  cy: number;
  /** Text column (non-readable) or headline baseline (readable). */
  textX: number;
  textRight: number;
  textY: number;
  titleSize: number;
};

/**
 * The open spread's chrome, CSS px: the title line above it, and below it the
 * progress row and (fly d) the shelf strip. The spread takes the rest.
 */
export const CHROME = {
  top: 12,
  progressGap: 10,
  progress: 26,
  gap: 4,
  strip: 46,
} as const;

export const sheetsOf = (issue: Issue) => Math.ceil((issue.leaves ?? 1) / 2);

export const readerLayout = (
  W: number,
  H: number,
  issue: Issue,
  title: string,
  /** Land where storyboard S1 puts the cover: 474×610 at x=140 in 1440×900. */
  storyboard = false,
): ReaderLayout => {
  const readable = isReadable(issue);
  if (readable) {
    const aspect = issue.pageAspect ?? issue.a;
    const size = Math.round(Math.min(titleSize(W), Math.max(28, H * 0.036)));
    const above = CHROME.top + Math.round(size * 1.04);
    const below =
      CHROME.progressGap +
      CHROME.progress +
      CHROME.gap +
      (storyboard ? CHROME.strip : 0);
    const room = H - above - below;
    const h = Math.round(Math.min(room, (W * 0.84) / 2 / aspect, 1000));
    const w = Math.round(h * aspect);
    const sheets = sheetsOf(issue);
    const top = above + (room - h) / 2;
    return {
      readable,
      w,
      h,
      thick: Math.round(w * 0.014 + sheets * 0.08),
      sheets,
      cx: W / 2,
      cy: top + h / 2,
      textX: W / 2 - w,
      textRight: W / 2 + w,
      textY: top - Math.round(size * 0.3),
      titleSize: size,
    };
  }
  if (storyboard && W < 768) {
    const col = W - 48;
    const h = Math.round(Math.min(H * 0.44, col / issue.a));
    const w = Math.round(h * issue.a);
    const top = 64;
    const longest = Math.max(title.length, 10);
    return {
      readable,
      w,
      h,
      thick: Math.round(w * 0.022),
      sheets: 1,
      cx: 24 + w / 2,
      cy: top + h / 2,
      textX: 24,
      textRight: 24 + col,
      textY: top + h + 32,
      titleSize: Math.round(Math.min(displaySize(W), col / (longest * 0.56))),
    };
  }
  if (storyboard) {
    const h = Math.round(Math.min(H * 0.678, (W * 0.33) / issue.a));
    const w = Math.round(h * issue.a);
    const left = Math.max(48, Math.round(W * 0.0972));
    const textX = left + w + Math.max(48, W * 0.0667);
    const col = Math.max(200, W - 48 - textX);
    const longest = Math.max(title.length, 10);
    return {
      readable,
      w,
      h,
      thick: Math.round(w * 0.022),
      sheets: 1,
      cx: left + w / 2,
      cy: H / 2,
      textX,
      textRight: textX + col,
      textY: H / 2 - h / 2,
      titleSize: Math.round(Math.min(displaySize(W), col / (longest * 0.56))),
    };
  }
  const col = Math.min(560, W * 0.36);
  const h = Math.round(Math.min(H * 0.66, (W * 0.38) / issue.a));
  const w = Math.round(h * issue.a);
  const gap = Math.max(48, W * 0.05);
  const start = (W - (w + gap + col)) / 2;
  const longest = Math.max(title.length, 10);
  return {
    readable,
    w,
    h,
    thick: Math.round(w * 0.022),
    sheets: 1,
    cx: start + w / 2,
    cy: H / 2,
    textX: start + w + gap,
    textRight: start + w + gap + col,
    textY: H / 2 - h / 2,
    titleSize: Math.round(Math.min(displaySize(W), col / (longest * 0.56))),
  };
};
