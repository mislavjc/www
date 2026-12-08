'use client';

import { IconChainLink1 } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconChainLink1';

import { serialize, type FilterState } from '../../lib/filters';

import { fmt } from './meta';

/** The address this view lives at, live as the filters change, and its count. */
export const UrlLine = ({
  state,
  count,
}: {
  state: FilterState;
  count: number;
}) => (
  <p className="flex items-center gap-2">
    <IconChainLink1
      aria-hidden
      className="size-3.5 shrink-0 text-(--ds-muted)"
    />
    <span className="ds-num min-w-0 truncate text-(--ds-muted)">
      mislavjc.com/lab/back-issues{serialize(state)}
    </span>
    <span className="flex-1" />
    <span className="ds-num text-(--ds-ink)" aria-live="polite">
      {fmt(count)}
    </span>
  </p>
);
