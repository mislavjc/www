import sharp from 'sharp';

import { chain, swaps } from './data';

const sources = new Map<string, { photo: string; blur?: number[][] }>([
  ...swaps.map((swap) => [swap.slug, swap] as const),
  ...chain.map((step) => [step.slug, step] as const),
]);

export const WIDTHS = [480, 1200] as const;

/**
 * Fetches the seller's photo from the platform's CDN, blurs the regions the
 * curation pass marked (number plates, a painted phone number), and resizes
 * it. Returns null when the slug is unknown or the ad's photo is gone.
 */
export async function loadPhoto(
  slug: string,
  width: number,
  format: 'webp' | 'jpeg' = 'webp',
): Promise<Buffer | null> {
  const source = sources.get(slug);
  if (!source) return null;

  const response = await fetch(source.photo, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
      Accept: 'image/avif,image/webp,image/jpeg,*/*',
    },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!response?.ok) return null;

  let image = Buffer.from(await response.arrayBuffer());
  const meta = await sharp(image)
    .metadata()
    .catch(() => null);
  if (!meta?.width || !meta.height) return null;

  if (source.blur?.length) {
    const { width: w, height: h } = meta;
    const patches = await Promise.all(
      source.blur.map(async ([x, y, bw, bh]) => {
        const left = Math.round(x * w);
        const top = Math.round(y * h);
        const pw = Math.max(1, Math.min(w - left, Math.round(bw * w)));
        const ph = Math.max(1, Math.min(h - top, Math.round(bh * h)));
        const coarse = await sharp(image)
          .extract({ left, top, width: pw, height: ph })
          .resize(
            Math.max(2, Math.round(pw / 14)),
            Math.max(2, Math.round(ph / 14)),
          )
          .toBuffer();
        const input = await sharp(coarse)
          .resize(pw, ph, { fit: 'fill' })
          .blur(Math.max(2, ph / 10))
          .toBuffer();
        return { input, left, top };
      }),
    );
    image = await sharp(image).composite(patches).toBuffer();
  }

  const resized = sharp(image)
    .rotate()
    .resize({ width, withoutEnlargement: true });
  return format === 'jpeg'
    ? resized.jpeg({ quality: 80 }).toBuffer()
    : resized.webp({ quality: 78 }).toBuffer();
}
