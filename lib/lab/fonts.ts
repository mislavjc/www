import localFont from 'next/font/local';

/**
 * Allo (SIL OFL 1.1, lib/lab/allo/OFL.txt), subset to Latin, Croatian and
 * Cyrillic with the roundness axis pinned at 20. wght and opsz stay variable.
 */
const allo = localFont({
  src: './allo/Allo-Lab.woff2',
  weight: '100 900',
  variable: '--ds-allo',
  display: 'swap',
  preload: true,
});

/** Put on the same element as .ds-root so --ds-font resolves. */
export const labFonts = allo.variable;
