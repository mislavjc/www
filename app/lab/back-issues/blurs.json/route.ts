import { runs } from '../lib/data';

export const dynamic = 'force-static';

/**
 * Every cover's ThumbHash, in wall.json's issue order. Kept apart from
 * wall.json so the wall builds without waiting on them; the client fetches
 * these once the wall is in and blurs covers as they near the viewport.
 */
export const GET = () =>
  Response.json(
    runs.flatMap((run) => run.issues.map((issue) => issue.th ?? '')),
  );
