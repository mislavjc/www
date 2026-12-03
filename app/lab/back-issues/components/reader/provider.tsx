'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { findIssue } from '../../lib/data';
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
export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  useEffect(() => {
    setRoutePrefetch((issue) => {
      const found = findIssue(issue.id);
      if (found) router.prefetch(issuePath(found.run, issue) + variantQuery());
    });
    return () => setRoutePrefetch(null);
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
      <div data-bi-page>{children}</div>
    </ReaderContext>
  );
};
