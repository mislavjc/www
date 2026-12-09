'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

import { SITE_NAME } from 'lib/site';

import { getRun } from '../../lib/data';
import type { IssueDetail } from '../../lib/model';
import { IssueDetailView } from '../issue-page/view';
import { readerStore } from '../reader/context';

import { useIssueKeys } from './keys';
import { closeMorph, openMorph, requestClose } from './morph';
import { BASE, issuePath, parseIssuePath } from './paths';

/** After a writer's name: focus the browse page's results heading once it shows. */
const focusResults = (tries = 120) => {
  const heading = document.querySelector<HTMLElement>('[data-bi-results]');
  if (heading) heading.focus({ preventScroll: true });
  else if (tries > 0) requestAnimationFrame(() => focusResults(tries - 1));
};

/**
 * The intercepted issue route: the issue page over the page it was opened
 * from, which stays mounted (faded out) underneath. The Morph plays before
 * the first paint; Esc, Close and Back all play the same close. Switching
 * issue (the strip, ←/→) replaces the URL and swaps in place, so Back always
 * leaves the issue.
 */
export const IssueModal = ({
  slug,
  id,
  detail,
  names,
}: {
  slug: string;
  id: string;
  detail: IssueDetail | null;
  names: Record<number, string>;
}) => {
  const run = getRun(slug)!;
  const issue = run.issues.find((item) => item.id === id)!;
  const router = useRouter();
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => openMorph(id, overlay.current!), [id]);

  useEffect(() => {
    const before = document.title;
    document.title = run.name + ', ' + issue.label + ' | ' + SITE_NAME;
    return () => {
      document.title = before;
    };
  }, [run.name, issue.label]);

  useIssueKeys(run, issue, {
    close: requestClose,
    go: (next) => router.replace(issuePath(run, next), { scroll: false }),
  });

  /**
   * A thumb inside the overlay (the strip) switches in place, replacing the
   * URL. Any other link within the lab (the run, a writer) plays the close
   * first, then replaces the issue's URL with its own.
   */
  const onClickCapture = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (event.button !== 0 || readerStore.get()) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a');
    if (!link || link.target || link.origin !== window.location.origin) return;
    const href = link.pathname + link.search;
    if (link.hasAttribute('data-bi-thumb')) {
      event.preventDefault();
      event.stopPropagation();
      router.replace(href, { scroll: false });
      return;
    }
    if (!link.pathname.startsWith(BASE) || parseIssuePath(link.pathname))
      return;
    event.preventDefault();
    event.stopPropagation();
    const person = link.hasAttribute('data-bi-person');
    void closeMorph().then(() => {
      router.replace(href, { scroll: false });
      if (person) focusResults();
    });
  };

  return (
    <div
      ref={overlay}
      data-bi-overlay
      role="dialog"
      aria-modal="true"
      aria-label={run.name + ', ' + issue.label}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain"
      onClickCapture={onClickCapture}
    >
      <IssueDetailView
        run={run}
        issue={issue}
        detail={detail}
        names={names}
        mode="overlay"
        onClose={requestClose}
      />
    </div>
  );
};
