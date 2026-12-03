import { issueCount, runs } from '../../lib/data';

export const PlainFooter = () => (
  <footer className="bi-label mt-32 flex flex-wrap justify-between gap-4 px-6 py-8 md:px-12">
    <span>
      Back Issues · {runs.length} runs · {issueCount.toLocaleString('en-US')}{' '}
      issues
    </span>
    <a
      className="bi-link text-(--bi-muted)"
      href="https://archive.org/details/magazine_rack"
      target="_blank"
      rel="noreferrer"
    >
      Data: archive.org/details/magazine_rack ↗
    </a>
  </footer>
);
