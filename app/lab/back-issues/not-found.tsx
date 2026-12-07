import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="px-(--ds-gutter) pt-16 pb-24 md:pt-24">
      <p className="ds-label text-(--ds-muted)">404</p>
      <h1 className="ds-display mt-6">Not on the shelf</h1>
      <p className="ds-body ds-measure mt-6 text-(--ds-muted)">
        No run, issue or person lives at this address. It may have been
        misspelled, or the issue was never scanned.
      </p>
      <nav className="mt-12 flex gap-6">
        <Link
          href="/lab/back-issues"
          className="ds-label ds-link -my-3 py-3 underline"
        >
          Back Issues
        </Link>
        <Link
          href="/lab/back-issues/people"
          className="ds-label ds-link -my-3 py-3"
        >
          People
        </Link>
      </nav>
    </main>
  );
}
