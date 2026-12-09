'use client';

import { useEffect, useState } from 'react';

import { coverUrl, placeholder } from '../../lib/cover';
import type { Issue } from '../../lib/data';

/**
 * The cover in a box that already has its aspect ratio, its colour and the
 * 192w the wall showed (cached, so it paints at once), then the 384w, swapped
 * for the 600w once that has decoded, so it never fades twice.
 */
/** Scans outside a cover's usual shape (a spine, a two-page spread) sit contained in a 3:4 box, as on the wall. */
const SANE = [0.5, 1.6] as const;
export const coverAspect = (issue: Issue) =>
  issue.a >= SANE[0] && issue.a <= SANE[1] ? issue.a : 3 / 4;

export const IssueCover = ({ issue, alt }: { issue: Issue; alt: string }) => {
  const [sharp, setSharp] = useState<string | null>(null);
  useEffect(() => {
    const next = new Image();
    let live = true;
    next.src = coverUrl(issue.id, 600);
    next.decode().then(
      () => live && setSharp(issue.id),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [issue.id]);
  const aspect = coverAspect(issue);
  const odd = aspect !== issue.a;
  return (
    <div
      data-bi-cover
      className="w-full rounded-(--ds-radius-object) shadow-(--ds-shadow-lift)"
      style={{
        aspectRatio: String(aspect),
        backgroundColor: issue.c,
        backgroundImage: odd
          ? undefined
          : [
              'url(' + coverUrl(issue.id, 192) + ')',
              ...(issue.th ? ['url(' + placeholder(issue.th) + ')'] : []),
            ].join(', '),
        backgroundSize: 'cover',
      }}
    >
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={coverUrl(issue.id, sharp === issue.id ? 600 : 384)}
        alt={alt}
        decoding="async"
        draggable={false}
        fetchPriority="high"
        className={
          'ds-img size-full rounded-(--ds-radius-object)' +
          (odd ? ' object-contain' : '')
        }
      />
    </div>
  );
};
