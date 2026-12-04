import type { CSSProperties } from 'react';

import { coverUrl, type CoverWidth, type Issue } from '../lib/data';

export const Cover = ({
  issue,
  width = 384,
  className,
  style,
  eager,
}: {
  issue: Issue;
  width?: CoverWidth;
  className?: string;
  style?: CSSProperties;
  eager?: boolean;
}) => (
  // oxlint-disable-next-line nextjs/no-img-element
  <img
    src={coverUrl(issue.id, width)}
    alt={issue.label}
    loading={eager ? 'eager' : 'lazy'}
    decoding="async"
    draggable={false}
    className={className}
    style={{ backgroundColor: issue.c, aspectRatio: String(issue.a), ...style }}
  />
);
