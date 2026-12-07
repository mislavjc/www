import Link from 'next/link';

import { BASE } from '../browse/meta';

export const ISFDB_CREDIT = {
  text: 'Contents and credits: ISFDB, CC BY 4.0',
  href: 'https://creativecommons.org/licenses/by/4.0/',
  site: 'https://www.isfdb.org',
};

/** Where the scans and the credits come from, and the way back out. */
export const Footer = () => (
  <footer className="mt-24 flex flex-col gap-6 border-t border-(--ds-rule) pt-6 pb-12 md:mt-32 md:flex-row md:items-baseline md:justify-between">
    <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
      Scans from the Internet Archive.{' '}
      <a
        href={ISFDB_CREDIT.site}
        target="_blank"
        rel="noreferrer"
        className="ds-link text-(--ds-ink) underline"
      >
        Contents and credits: ISFDB
      </a>
      ,{' '}
      <a
        href={ISFDB_CREDIT.href}
        target="_blank"
        rel="noreferrer"
        className="ds-link underline"
      >
        CC BY 4.0
      </a>
      .
    </p>
    <nav aria-label="Back Issues" className="flex flex-wrap gap-x-6 gap-y-2">
      <Link href={BASE} className="ds-label ds-link -my-3 py-3">
        Shelf
      </Link>
      <Link href={BASE + '/people'} className="ds-label ds-link -my-3 py-3">
        People
      </Link>
      <Link href={BASE + '/search'} className="ds-label ds-link -my-3 py-3">
        Search
      </Link>
      <Link href="/" className="ds-label ds-link -my-3 py-3 text-(--ds-muted)">
        mislavjc.com
      </Link>
    </nav>
  </footer>
);
