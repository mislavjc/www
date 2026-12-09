import { blurUrl } from '../lib/blur-list';
import { runs } from '../lib/data';

import { spineColor, spineShares } from '../components/shelf/spines';
import type { WallData } from '../components/wall/cards';

export const dynamic = 'force-static';

/**
 * What the browse page's client needs to build the wall and the shelf
 * strips, and nothing else: built once from runs.json at build time and
 * fetched by the page beside its scripts, never bundled.
 */
export const GET = () => {
  const data: WallData = {
    blurs: blurUrl,
    runs: runs.map((run) => [run.slug, run.name]),
    issues: runs.flatMap((run, r) => {
      const shares = spineShares(run.issues);
      return run.issues.map(
        (issue, i) =>
          [
            r,
            issue.id,
            issue.y,
            issue.m,
            issue.a,
            issue.c,
            spineColor(issue),
            Math.round(shares[i] * 100) / 100,
          ] as const,
      );
    }),
  };
  return Response.json(data);
};
