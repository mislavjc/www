'use client';

import { useEffect, useState } from 'react';

import { atlasCell } from '../../lib/atlas';
import { coverUrl, type Issue, type Run } from '../../lib/data';

/**
 * The cover over its atlas cell (already decoded from the shelf, so the
 * morph never flies an empty box), first as the 384w thumb the page was opened from (already in
 * cache), swapped for the 600w once that has decoded, so it never fades twice.
 */
export const IssueCover = ({
  run,
  issue,
  alt,
}: {
  run: Run;
  issue: Issue;
  alt: string;
}) => {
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
        ...atlasCell(
          run,
          run.issues.findIndex((i) => i.id === issue.id),
        ),
        aspectRatio: String(issue.a),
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
