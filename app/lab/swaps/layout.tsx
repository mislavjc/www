import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import './swaps.css';

const geist = Geist({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--sw-sans',
});
const geistMono = Geist_Mono({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  variable: '--sw-mono',
});

export const metadata: Metadata = {
  title: { default: 'Will Swap For (lab)', template: '%s · Will Swap For' },
  description:
    'Classified ads from thirteen countries that name a price, then offer to take a pig instead.',
  robots: { index: false, follow: false, nocache: true },
};

export default function SwapsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`sw-root ${geist.variable} ${geistMono.variable}`}>
      {children}
    </div>
  );
}
