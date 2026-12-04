'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

import { findIssue, getRun, runs } from '../../lib/data';
import { variantQuery } from '../../lib/variants';
import { markSource } from '../issue/morph';
import { issuePath } from '../issue/paths';

import { ReaderContext, type OpenRequest } from './context';
import { preloadIssue, setRoutePrefetch } from './gl-store';
import { findSource } from './source';

/**
 * Opening an issue is a soft navigation to its route. The @modal slot
 * intercepts it, so the issue page comes up over this page, which stays
 * mounted with its state and scroll, in a view transition that morphs the
 * clicked cover into place; Back plays it in reverse. Loaded directly, the
 * same URL is the issue's full page. Hovering a cover prefetches its route,
 * so the navigation commits without a round trip.
 */
const COVER_PATH = '/api/back-issues/cover/';

export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  useEffect(() => {
    setRoutePrefetch((issue) => {
      const found = findIssue(issue.id);
      if (found) router.prefetch(issuePath(found.run, issue) + variantQuery());
    });
    return () => setRoutePrefetch(null);
  }, [router]);

  /**
   * Viewport prefetching, the way <Link> does it: once the page is idle, the
   * routes of the covers scrolled into view are prefetched one idle slice at
   * a time, capped at the first screenful or so, so a cold click commits
   * without a round trip for the issue's payload. One issue of this page's
   * run goes first, at mount: any issue's payload brings the issue page's
   * code with it, so even a click before idle, or on a shelf of spines
   * with no cover images, never waits on that chunk.
   */
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = page.current;
    if (!root) return;
    const idle = (fn: () => void) =>
      window.requestIdleCallback
        ? window.requestIdleCallback(fn, { timeout: 2000 })
        : window.setTimeout(fn, 300);
    const cancel = (id: number) =>
      window.cancelIdleCallback
        ? window.cancelIdleCallback(id)
        : window.clearTimeout(id);
    const queue: string[] = [];
    const seen = new Set<string>();
    const job = { id: 0 };
    const first = (
      getRun(window.location.pathname.split('/')[3] ?? '') ?? runs[0]
    ).issues[0];
    seen.add(first.id);
    queue.push(first.id);
    const flush = () => {
      job.id = 0;
      const id = queue.shift();
      const found = id && findIssue(id);
      if (found)
        router.prefetch(issuePath(found.run, found.issue) + variantQuery());
      if (queue.length) job.id = idle(flush);
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || seen.size >= 16) continue;
        observer.unobserve(entry.target);
        const src = entry.target.getAttribute('src') ?? '';
        const id = decodeURIComponent(
          src.split(COVER_PATH)[1]?.split('?')[0] ?? '',
        );
        if (!id || seen.has(id)) continue;
        seen.add(id);
        queue.push(id);
      }
      if (seen.size >= 16) observer.disconnect();
      if (queue.length && !job.id) job.id = idle(flush);
    });
    job.id = window.setTimeout(flush, 0);
    const start = idle(() => {
      for (const img of root.querySelectorAll(`img[src*="${COVER_PATH}"]`))
        observer.observe(img);
    });
    return () => {
      cancel(start);
      if (job.id) {
        cancel(job.id);
        window.clearTimeout(job.id);
      }
      observer.disconnect();
    };
  }, [router]);

  const openIssue = useCallback(
    (request: OpenRequest) => {
      if (document.querySelector('[data-fps-surface="issue"]')) return;
      markSource(findSource(request), request.issue);
      document.documentElement.dataset.biIssue = '';
      preloadIssue(request.issue, 0);
      router.push(issuePath(request.run, request.issue) + variantQuery(), {
        scroll: false,
        transitionTypes: ['bi-issue'],
      });
    },
    [router],
  );

  return (
    <ReaderContext value={openIssue}>
      <div ref={page} data-bi-page>
        {children}
      </div>
    </ReaderContext>
  );
};
