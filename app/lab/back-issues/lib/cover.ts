import { thumbHashToDataURL } from 'thumbhash';

/** Widths the cover route resizes to. Its own module, so the wall's client code can build URLs without runs.json. */
export const coverWidths = [96, 192, 256, 384, 600] as const;
export type CoverWidth = (typeof coverWidths)[number];

export const coverUrl = (id: string, w: CoverWidth = 384) =>
  '/api/back-issues/cover/' + encodeURIComponent(id) + '?w=' + w;

const blurs = new Map<string, string>();
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

/** Decoded placeholders kept, most recent last: a long scroll does not grow without bound. */
const KEEP = 300;

/** A cover's ThumbHash (Issue.th) as a blurred data URL to paint while it loads. Memoised (LRU). */
export const placeholder = (th: string) => {
  let url = blurs.get(th);
  if (url) blurs.delete(th);
  else url = thumbHashToDataURL(fromBase64(th));
  blurs.set(th, url);
  if (blurs.size > KEEP) blurs.delete(blurs.keys().next().value!);
  return url;
};
