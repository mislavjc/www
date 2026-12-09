'use client';

import { useEffect, useRef, useState } from 'react';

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

export const IssueCover = ({
  issue,
  alt,
  fromWall = false,
}: {
  issue: Issue;
  alt: string;
  /** Opened from the wall, whose 192w is in the cache and paints at once. */
  fromWall?: boolean;
}) => {
  const [sharp, setSharp] = useState<string | null>(null);
  /** The 384w (the LCP image) has loaded: only then fetch the 600w, at low priority. */
  const [shown, setShown] = useState<string | null>(null);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (img.current?.complete && img.current.naturalWidth) setShown(issue.id);
  }, [issue.id]);
  useEffect(() => {
    if (shown !== issue.id) return;
    const next = new Image();
    let live = true;
    next.fetchPriority = 'low';
    next.src = coverUrl(issue.id, 600);
    next.decode().then(
      () => live && setSharp(issue.id),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [issue.id, shown]);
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
              ...(fromWall ? ['url(' + coverUrl(issue.id, 192) + ')'] : []),
              ...(issue.th ? ['url(' + placeholder(issue.th) + ')'] : []),
            ].join(', ') || undefined,
        backgroundSize: 'cover',
      }}
    >
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        ref={img}
        src={coverUrl(issue.id, sharp === issue.id ? 600 : 384)}
        onLoad={() => setShown(issue.id)}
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
