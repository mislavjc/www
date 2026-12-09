import Link from 'next/link';

import { ISFDB_CREDIT } from '../../lib/data';

/** Where the scans and the credits come from, and the way back out. */
export const Footer = () => (
  <footer
    id="bi-footer"
    tabIndex={-1}
    className="mt-16 flex flex-col gap-4 border-t border-(--ds-rule) pt-4 pb-8 md:flex-row md:items-baseline md:justify-between"
  >
    <p className="ds-body max-w-(--ds-measure) text-(--ds-muted)">
      Scans from the Internet Archive.{' '}
      <a
        href={ISFDB_CREDIT.href}
        target="_blank"
        rel="noreferrer"
        className="ds-link text-(--ds-ink) underline"
      >
        Contents and credits: ISFDB
      </a>
      ,{' '}
      <a
        href={ISFDB_CREDIT.license}
        target="_blank"
        rel="noreferrer"
        className="ds-link underline"
      >
        CC BY 4.0
      </a>
      .
    </p>
    <Link
      href="/"
      prefetch={false}
      className="ds-body ds-link bi-hit text-(--ds-muted)"
    >
      mislavjc.com
    </Link>
  </footer>
);
