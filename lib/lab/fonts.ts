import localFont from 'next/font/local';

/**
 * Allo (SIL OFL 1.1, lib/lab/allo/OFL.txt) with the roundness axis pinned at
 * 20; wght and opsz stay variable. Split in two: the Latin and Croatian file
 * preloads; the Cyrillic file is limited by unicode-range, so it downloads
 * only when a page shows a Cyrillic glyph. It leads --ds-font without a
 * fallback of its own, so Latin text falls through to Allo, not to Arial.
 */
const allo = localFont({
  src: './allo/Allo-Lab-Latin.woff2',
  weight: '100 900',
  variable: '--ds-allo',
  display: 'swap',
  preload: true,
});

const alloCyrillic = localFont({
  src: './allo/Allo-Lab-Cyrillic.woff2',
  weight: '100 900',
  variable: '--ds-allo-cyrillic',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0400-052F, U+20B4' }],
});

/** Put on the same element as .ds-root so --ds-font resolves. */
export const labFonts = allo.variable + ' ' + alloCyrillic.variable;
