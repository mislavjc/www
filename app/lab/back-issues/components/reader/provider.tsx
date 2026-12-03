'use client';

import {
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { Issue, Run } from '../../lib/data';
import { clearSource, markSource } from '../issue/morph';
import { issuePath, parseIssuePath } from '../issue/paths';
import { IssueView } from '../issue/view';

import { ReaderContext, type OpenRequest } from './context';
import { preloadIssue } from './gl-store';
import { findSource, type Source } from './source';

type Open = { run: Run; issue: Issue; source?: Source };

/**
 * Opening an issue is a navigation: the URL becomes the issue's own route,
 * the page underneath stays mounted, and the issue page comes up over it in
 * a view transition that morphs the clicked cover into place. Back, the
 * Close button and Escape all go back through history, which plays the
 * morph in reverse. A reload on that URL renders the issue's standalone page.
 */
export const ReaderProvider = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState<Open | null>(null);
  const last = useRef<Open | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);

  const openIssue = useCallback((request: OpenRequest) => {
    if (last.current) return;
    const source = findSource(request);
    markSource(source, request.issue);
    preloadIssue(request.issue, 0);
    const next = { run: request.run, issue: request.issue, source };
    last.current = next;
    pushed.current = true;
    startTransition(() => {
      addTransitionType('bi-issue');
      window.history.pushState(
        null,
        '',
        issuePath(request.run, request.issue) + window.location.search,
      );
      setOpen(next);
    });
  }, []);

  const close = useCallback(() => {
    if (pushed.current) {
      window.history.back();
      return;
    }
    const base = window.location.pathname.replace(/\/[^/]+\/[^/]+\/?$/, '');
    startTransition(() => {
      addTransitionType('bi-issue');
      window.history.replaceState(null, '', base + window.location.search);
      setOpen(null);
    });
  }, []);

  const switchTo = useCallback((issue: Issue) => {
    const current = last.current;
    if (!current) return;
    const next = { run: current.run, issue };
    last.current = next;
    startTransition(() => {
      addTransitionType('bi-switch');
      window.history.replaceState(
        null,
        '',
        issuePath(current.run, issue) + window.location.search,
      );
      setOpen(next);
    });
  }, []);

  useEffect(() => {
    const onPop = () => {
      const found = parseIssuePath(window.location.pathname);
      const previous = last.current;
      const next = found
        ? previous?.issue.id === found.issue.id
          ? previous
          : found
        : null;
      if (!found) pushed.current = false;
      last.current = next;
      startTransition(() => {
        addTransitionType('bi-issue');
        setOpen(next);
      });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  /**
   * Layout effects run inside the view transition's update, before the new
   * state is measured. Opening takes the name off the clicked element so only
   * the issue page's cover holds it; closing hands it back and shows the page
   * again, so the morph lands on it.
   */
  const shown = useRef<Open | null>(null);
  useLayoutEffect(() => {
    const previous = shown.current;
    shown.current = open;
    if (open) {
      if (!previous) clearSource();
      return;
    }
    if (!previous) return;
    const root = page.current;
    if (root) {
      root.style.visibility = '';
      root.inert = false;
      root.closest<HTMLElement>('.bi-root')?.style.removeProperty('overflow');
    }
    if (previous.source) markSource(previous.source, previous.issue);
  }, [open]);

  /**
   * Effects run once the view transition has finished: the source gives up
   * the name it took back for the closing morph, and the covered page stops
   * painting and scrolling.
   */
  useEffect(() => {
    clearSource();
    if (!open) return;
    const root = page.current;
    if (!root) return;
    root.style.visibility = 'hidden';
    root.inert = true;
    root
      .closest<HTMLElement>('.bi-root')
      ?.style.setProperty('overflow', 'hidden');
  }, [open]);

  return (
    <ReaderContext value={openIssue}>
      <div ref={page}>{children}</div>
      {open ? (
        <IssueView
          run={open.run}
          issue={open.issue}
          source={open.source}
          onClose={close}
          onSwitch={switchTo}
        />
      ) : null}
    </ReaderContext>
  );
};
