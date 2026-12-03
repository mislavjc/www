import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="px-6 pt-16 pb-24 md:px-12 md:pt-24">
      <p className="bi-label text-(--bi-muted)">404</p>
      <h1 className="bi-display mt-6">Not on the shelf</h1>
      <p className="bi-label mt-6 max-w-[62ch] text-pretty text-(--bi-muted)">
        No run or issue lives at this address. It may have been misspelled, or
        the issue was never scanned.
      </p>
      <nav className="bi-label mt-12 flex gap-4">
        <Link href="/lab/back-issues" className="bi-link">
          Back Issues
        </Link>
        <Link href="/lab/back-issues#runs" className="bi-link">
          All runs →
        </Link>
      </nav>
    </main>
  );
}
