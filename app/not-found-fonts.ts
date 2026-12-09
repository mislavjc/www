import { Instrument_Serif } from 'next/font/google';
import localFont from 'next/font/local';

import { cn } from 'lib/utils';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  preload: false,
  variable: '--font-serif',
});

const craftworkSans = localFont({
  src: '../public/fonts/CraftworkSans.ttf',
  variable: '--font-sans',
  display: 'swap',
  preload: false,
});

const craftworkGrotesk = localFont({
  src: [
    {
      path: '../public/fonts/CraftworkGrotesk-Medium.ttf',
      weight: '500',
      style: 'normal',
    },
    {
      path: '../public/fonts/CraftworkGrotesk-Heavy.ttf',
      weight: '900',
      style: 'normal',
    },
  ],
  variable: '--font-craftwork-grotesk',
  display: 'swap',
  preload: false,
});

/**
 * The site's faces for the global 404, which Next bundles with every route:
 * the same files as (site)/fonts.ts, but never preloaded, so lab routes
 * don't fetch them.
 */
export const notFoundFonts = cn(
  instrumentSerif.variable,
  craftworkSans.variable,
  craftworkGrotesk.variable,
);
