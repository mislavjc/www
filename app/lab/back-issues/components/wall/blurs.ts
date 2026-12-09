import sharp from 'sharp';
import { thumbHashToRGBA } from 'thumbhash';

import type { WallItem } from './cards';

/**
 * The server's first-screen blurs as tiny WebP data URLs, about 150 bytes
 * each: decoded from the ThumbHash at build time, so the blur is there at
 * first paint with no script. Only the first rows get one (each URL ships
 * twice, in the HTML and the RSC payload); the rest of the server's covers
 * and every client-built one decode theirs in the browser (placeholder()
 * in lib/cover).
 */
export const serverBlurs = async (items: WallItem[]) => {
  const blurs = new Map<string, string>();
  for (const { issue } of items) {
    if (!issue.th) continue;
    const { w, h, rgba } = thumbHashToRGBA(Buffer.from(issue.th, 'base64'));
    const webp = await sharp(Buffer.from(rgba), {
      raw: { width: w, height: h, channels: 4 },
    })
      .resize(12)
      .webp({ quality: 50 })
      .toBuffer();
    blurs.set(issue.id, 'data:image/webp;base64,' + webp.toString('base64'));
  }
  return blurs;
};
