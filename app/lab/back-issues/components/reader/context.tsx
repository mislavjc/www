'use client';

import { createContext, useContext } from 'react';

import type { Issue, Run } from '../../lib/data';

export type OpenRequest = {
  run: Run;
  issue: Issue;
  /** Screen rect of the element that was clicked, so the issue can fly from it. */
  from?: DOMRect;
  source: 'cover' | 'spine';
  /**
   * For a source with no element of its own (a slice of the hero wordmark):
   * builds a stand-in over it that the cover's morph starts from.
   */
  stand?: () => HTMLElement | undefined;
  /** Opened from inside the reader, so the page behind is already veiled. */
  chained?: boolean;
};

export const ReaderContext = createContext<(request: OpenRequest) => void>(
  () => {},
);

export const useOpenIssue = () => useContext(ReaderContext);

/**
 * Placeholder for the motion branch's reader hook (the brief's contract):
 * until it lands, reading opens the exact page on archive.org.
 */
export default function useReader() {
  return {
    openReader: (id: string, leaf?: number) =>
      window.open(
        'https://archive.org/details/' +
          id +
          (leaf === undefined ? '' : '/page/n' + leaf),
        '_blank',
        'noreferrer',
      ),
    readable: true,
  };
}
