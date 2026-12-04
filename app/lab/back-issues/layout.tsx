import { preconnect } from 'react-dom';
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import { FpsOverlay } from './components/fps';
import { ScrollMemory } from './components/scroll-memory';
import { SiteInert } from './components/site-inert';

import './tokens.css';
import './back-issues.css';

const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--bi-sans' });
const geistMono = Geist_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--bi-mono',
});

export const metadata: Metadata = {
  title: 'Back Issues (lab)',
  description: 'Scanned magazines from the Internet Archive, run by run.',
  robots: { index: false, follow: false, nocache: true },
};

export default function BackIssuesLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  /** An issue opened over the page, through the intercepted issue route. */
  modal: React.ReactNode;
}) {
  preconnect('https://iiif.archive.org', { crossOrigin: 'anonymous' });
  return (
    <div className={'bi-root ' + geist.variable + ' ' + geistMono.variable}>
      {children}
      {modal}
      <ScrollMemory />
      <SiteInert />
      <FpsOverlay />
    </div>
  );
}
