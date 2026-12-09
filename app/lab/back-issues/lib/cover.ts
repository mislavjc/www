/** Widths the cover route resizes to. Its own module, so the wall's client code can build URLs without runs.json. */
export const coverWidths = [96, 192, 256, 384, 600] as const;
export type CoverWidth = (typeof coverWidths)[number];

export const coverUrl = (id: string, w: CoverWidth = 384) =>
  '/api/back-issues/cover/' + encodeURIComponent(id) + '?w=' + w;
