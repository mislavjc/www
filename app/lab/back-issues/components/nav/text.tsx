import { runs } from '../../lib/data';
import { LabLink as Link } from '../lab-link';

export const TextNav = ({ current }: { current?: string }) => (
  <header className="bi-label flex items-baseline justify-between px-6 pt-6 md:px-12 md:pt-8">
    <Link href="/lab/back-issues" className="bi-link bi-body">
      Back Issues
    </Link>
    <span className="hidden text-(--bi-muted) lg:block">
      Scanned magazines from the Internet Archive
    </span>
    <nav className="flex gap-4">
      {runs.slice(0, 4).map((run) => (
        <Link
          key={run.slug}
          href={'/lab/back-issues/' + run.slug}
          className="bi-link hidden md:inline"
          aria-current={current === run.slug}
        >
          {run.name}
        </Link>
      ))}
      <Link href="/lab/back-issues#runs" className="bi-link">
        All runs
      </Link>
    </nav>
  </header>
);
