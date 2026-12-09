import type { Metadata } from 'next';

import { Providers } from 'components/providers';

import NotFound from './(site)/not-found';
import { notFoundFonts } from './not-found-fonts';

import './(site)/globals.css';

export const metadata: Metadata = {
  title: 'Not found',
};

/** Unmatched URLs, outside both root layouts (the site and the lab). */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={notFoundFonts}>
      <body className="bg-stone-50 font-sans text-stone-900 antialiased">
        <Providers>
          <NotFound />
        </Providers>
      </body>
    </html>
  );
}
