import type { Issue } from '../../lib/data';
import type { Sort } from '../../lib/filters';

const hash = (text: string) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** Oldest or newest first, or a stable shuffle when the view has a seed. */
export const ordered = (issues: Issue[], sort: Sort, shuffle?: string) => {
  if (shuffle)
    return issues.toSorted(
      (a, b) => hash(shuffle + a.id) - hash(shuffle + b.id),
    );
  const out = issues.toSorted((a, b) => a.y - b.y || a.m - b.m);
  return sort === 'newest' ? out.reverse() : out;
};
