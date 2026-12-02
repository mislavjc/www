import {
  Anton,
  Courier_Prime,
  IBM_Plex_Mono,
  Oswald,
  Permanent_Marker,
  Six_Caps,
  Special_Elite,
  VT323,
} from 'next/font/google';

const anton = Anton({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--m-anton',
  preload: false,
});

const oswald = Oswald({
  weight: '600',
  subsets: ['latin', 'latin-ext'],
  variable: '--m-oswald',
  preload: false,
});

const sixCaps = Six_Caps({
  weight: '400',
  subsets: ['latin'],
  variable: '--m-sixcaps',
  preload: false,
});

const plexMono = IBM_Plex_Mono({
  weight: ['400', '600', '700'],
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--m-mono',
  preload: false,
});

const vt323 = VT323({
  weight: '400',
  subsets: ['latin'],
  variable: '--m-vt',
  preload: false,
});

const courierPrime = Courier_Prime({
  weight: '700',
  subsets: ['latin'],
  variable: '--m-courier',
  preload: false,
});

const specialElite = Special_Elite({
  weight: '400',
  subsets: ['latin'],
  variable: '--m-elite',
  preload: false,
});

const permanentMarker = Permanent_Marker({
  weight: '400',
  subsets: ['latin'],
  variable: '--m-marker',
  preload: false,
});

export const musicFonts = [
  anton,
  oswald,
  sixCaps,
  plexMono,
  vt323,
  courierPrime,
  specialElite,
  permanentMarker,
]
  .map((font) => font.variable)
  .join(' ');
