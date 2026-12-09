import { createHash } from 'node:crypto';

import { runs } from './data';

/** Every cover's ThumbHash, in wall.json's issue order. */
export const blurList = JSON.stringify(
  runs.flatMap((run) => run.issues.map((issue) => issue.th ?? '')),
);

/** Where the list lives: its content hash is in the path, so it caches forever. */
export const blurUrl =
  '/lab/back-issues/blurs/' +
  createHash('sha256').update(blurList).digest('hex').slice(0, 12);
