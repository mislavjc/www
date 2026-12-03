'use client';

import { createContext, useContext } from 'react';

import type { Issue, Run } from '../../lib/data';

export type OpenRequest = {
  run: Run;
  issue: Issue;
  /** Screen rect of the element that was clicked, so the issue can fly from it. */
  from?: DOMRect;
  source: 'cover' | 'spine';
  /** Opened from inside the reader, so the page behind is already veiled. */
  chained?: boolean;
};

export const ReaderContext = createContext<(request: OpenRequest) => void>(
  () => {},
);

export const useOpenIssue = () => useContext(ReaderContext);
