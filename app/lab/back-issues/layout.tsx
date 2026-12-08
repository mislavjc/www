import { preconnect } from 'react-dom';
import type { Metadata } from 'next';

import { labFonts } from 'lib/lab/fonts';
import 'lib/lab/tokens.css';

import { CommandK } from './components/controls';
import { ReaderHost } from './components/reader/host';
import { ScrollMemory } from './components/scroll-memory';
import { SiteInert } from './components/site-inert';

import './back-issues.css';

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
    <div className={'bi-root ds-root ds-shell ' + labFonts}>
      {children}
      {modal}
      <CommandK />
      <ReaderHost />
      <ScrollMemory />
      <SiteInert />
    </div>
  );
}
