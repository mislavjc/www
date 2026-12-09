'use client';

import { useEffect, useState } from 'react';

import { coverUrl } from '../../lib/cover';
import type { Issue } from '../../lib/data';

/**
 * The cover in a box that already has its aspect ratio, its colour and the
 * 192w the wall showed (cached, so it paints at once), then the 384w, swapped
 * for the 600w once that has decoded, so it never fades twice.
 */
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
  return (
    <div
      data-bi-cover
      className="w-full rounded-(--ds-radius-object) shadow-(--ds-shadow-lift)"
      style={{
        aspectRatio: String(issue.a),
        backgroundColor: issue.c,
        backgroundImage: 'url(' + coverUrl(issue.id, 192) + ')',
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
        className="ds-img size-full rounded-(--ds-radius-object)"
      />
    </div>
  );
};
