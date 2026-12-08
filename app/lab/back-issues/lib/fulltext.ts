/**
 * The full-text search page is gone; the reader still types the hits it can
 * be opened with, so the shape stays until the reader drops it.
 */
export type Box = {
  l: number;
  t: number;
  r: number;
  b: number;
  /** Page size the box is measured against. */
  width: number;
  height: number;
};

export type FullTextHit = {
  issueId: string;
  /** IA leaf, 0-based, as in archive.org/details/<id>/page/n<leaf>. */
  leaf: number;
  /** Printed page number, when a page map knows it. */
  page?: string;
  /** The matching passage, with markup removed. */
  snippet: string;
  /** Where the query matched inside snippet, as [start, end) offsets. */
  hits: [number, number][];
  boxes: Box[];
};
