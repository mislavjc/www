import type { Metadata } from 'next';

import { Providers } from 'components/providers';

import { siteFonts } from './(site)/fonts';
import NotFound from './(site)/not-found';

import './(site)/globals.css';

export const metadata: Metadata = {
  title: 'Not found',
};

/** Unmatched URLs, outside both root layouts (the site and the lab). */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={siteFonts}>
      <body className="bg-stone-50 font-sans text-stone-900 antialiased">
        <Providers>
          <NotFound />
        </Providers>
      </body>
    </html>
  );
}
