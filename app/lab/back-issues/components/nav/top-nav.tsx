import { IconMagnifyingGlass } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import Link from 'next/link';

import { BASE, totalsLine } from '../browse/meta';

/**
 * The bar above every page but the landing: the name, Shelf and People as
 * labels, the counts, and Search with its / key.
 */
export const TopNav = ({
  current,
}: {
  current?: 'shelf' | 'people' | 'search';
}) => (
  <header className="flex items-center gap-8 border-b border-(--ds-rule) py-2 max-md:gap-4 max-md:border-0 max-md:pt-6 max-md:pb-0">
    <Link
      href={BASE}
      aria-label="Back Issues"
      className="flex min-h-10 items-center text-(--ds-ink) pointer-coarse:min-h-11"
    >
      <span
        aria-hidden
        className="ds-body max-md:hidden"
        style={{ fontWeight: 'var(--ds-strong)' }}
      >
        Back Issues
      </span>
      <span aria-hidden className="ds-title md:hidden">
        Back Issues
      </span>
    </Link>
    <nav
      aria-label="Back Issues"
      className="flex items-center gap-6 max-md:hidden"
    >
      <Link
        href={BASE}
        aria-current={current === 'shelf' ? 'page' : undefined}
        className={
          'ds-label ds-link bi-hit ' +
          (current === 'shelf' ? 'text-(--ds-ink)' : 'text-(--ds-muted)')
        }
      >
        Shelf
      </Link>
      <Link
        href={BASE + '/people'}
        aria-current={current === 'people' ? 'page' : undefined}
        className={
          'ds-label ds-link bi-hit ' +
          (current === 'people' ? 'text-(--ds-ink)' : 'text-(--ds-muted)')
        }
      >
        People
      </Link>
    </nav>
    <div className="flex-1" />
    <span className="ds-num text-(--ds-muted) max-lg:hidden">{totalsLine}</span>
    <Link
      href={BASE + '/search'}
      aria-current={current === 'search' ? 'page' : undefined}
      aria-keyshortcuts="/"
      className="flex h-10 items-center gap-2 max-md:size-11 max-md:justify-center"
    >
      <IconMagnifyingGlass aria-hidden className="size-4 max-md:size-5" />
      <span className="ds-label max-md:sr-only">Search</span>
      <kbd className="ds-label flex h-5 min-w-5 items-center justify-center rounded-(--ds-radius-object) bg-(--ds-surface) px-1 text-(--ds-muted) max-md:hidden">
        /
      </kbd>
    </Link>
  </header>
);
