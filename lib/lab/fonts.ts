import { Geist, Geist_Mono } from 'next/font/google';

const geist = Geist({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--ds-geist',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--ds-geist-mono',
  display: 'swap',
});

/** Put on the same element as .ds-root so --ds-font-sans and --ds-font-mono resolve. */
export const labFonts = geist.variable + ' ' + geistMono.variable;
