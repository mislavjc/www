import type { Metadata } from 'next';
import PlausibleProvider from 'next-plausible';

import { SITE_NAME, SITE_URL } from 'lib/site';

import './lab.css';

export const metadata: Metadata = {
  title: { default: 'Lab', template: `%s | ${SITE_NAME}` },
  metadataBase: new URL(SITE_URL),
  robots: { index: false, follow: false, nocache: true },
};

/**
 * The lab's own root: none of the main site's navigation, footer, music
 * widget or motion providers, so a lab route ships only its own code.
 */
export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <PlausibleProvider>
        <body className="antialiased">{children}</body>
      </PlausibleProvider>
    </html>
  );
}
