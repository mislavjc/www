'use client';

import { useEffect, useRef, useState } from 'react';

import type { Issue } from '../../lib/data';
import { runOf } from '../browse/meta';

import { CoverCard } from './cover-card';

const PAGE = 48;

/**
 * Covers on wells, four across (two on a phone), rendered a page at a time
 * as the end of the wall scrolls near.
 */
export const Wall = ({
  issues,
  withRun = true,
  columns = 'grid-cols-2 md:grid-cols-4',
  size = 'lg',
}: {
  issues: Issue[];
  withRun?: boolean;
  columns?: string;
  size?: 'md' | 'lg';
}) => {
  const [shown, setShown] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  const more = shown < issues.length;

  useEffect(() => {
    const el = end.current;
    if (!el || !more) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setShown((n) => n + PAGE),
      { rootMargin: '1200px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [more, shown]);

  return (
    <>
      <ul className={'grid gap-x-4 gap-y-8 md:gap-x-6 md:gap-y-12 ' + columns}>
        {issues.slice(0, shown).map((issue, i) => (
          <li key={issue.id}>
            <CoverCard
              run={runOf(issue)}
              issue={issue}
              size={size}
              withRun={withRun}
              eager={i < 4}
            />
          </li>
        ))}
      </ul>
      {more && <div ref={end} className="h-px" />}
    </>
  );
};
