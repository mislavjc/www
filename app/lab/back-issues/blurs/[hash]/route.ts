import { blurList, blurUrl } from '../../lib/blur-list';

export const dynamic = 'force-static';
export const dynamicParams = false;

export const generateStaticParams = () => [
  { hash: blurUrl.slice(blurUrl.lastIndexOf('/') + 1) },
];

/**
 * Every cover's ThumbHash, in wall.json's issue order. Kept apart from
 * wall.json so the wall builds without waiting on them; the client fetches
 * these once the wall is in and blurs covers as they near the viewport.
 * wall.json names this URL; next.config caches it as immutable.
 */
export const GET = () =>
  new Response(blurList, {
    headers: { 'content-type': 'application/json' },
  });
