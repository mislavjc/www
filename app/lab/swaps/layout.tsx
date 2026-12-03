import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import { SwapsShell } from './app';

import './swaps.css';

const geist = Geist({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  weight: ['400', '500'],
  variable: '--sw-sans',
});
const geistMono = Geist_Mono({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  weight: ['400'],
  variable: '--sw-mono',
});

export const metadata: Metadata = {
  title: { default: 'Will Swap For (lab)', template: '%s · Will Swap For' },
  description:
    'Classified ads from thirteen countries that name a price, then offer to take a pig instead.',
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The gallery and the wall live in this layout, not in the pages, so moving
 * between them keeps one React tree and the photo can travel as a shared
 * element. The pages only carry metadata and share cards.
 */
export default function SwapsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SwapsShell className={`${geist.variable} ${geistMono.variable}`}>
      {children}
    </SwapsShell>
  );
}
