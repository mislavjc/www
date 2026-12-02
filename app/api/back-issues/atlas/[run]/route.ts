import { ATLAS, getRun } from 'app/lab/back-issues/lib/data';
import sharp, { type OverlayOptions } from 'sharp';

import { fetchImage, IMMUTABLE } from '../../ia';

export const maxDuration = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ run: string }> },
) {
  const { run: slug } = await params;
  const run = getRun(slug);
  if (!run) return new Response('Unknown run', { status: 404 });

  const { cols, cellW, cellH } = ATLAS;
  const rows = Math.ceil(run.issues.length / cols);
  const cells: OverlayOptions[] = [];
  let next = 0;

  await Promise.all(
    Array.from({ length: 16 }, async () => {
      while (next < run.issues.length) {
        const index = next++;
        const issue = run.issues[index];
        const left = (index % cols) * cellW;
        const top = Math.floor(index / cols) * cellH;
        const image = await fetchImage(
          'https://archive.org/services/img/' + issue.id,
          10_000,
        );
        const input = image
          ? await sharp(image)
              .resize(cellW, cellH, { fit: 'cover', position: 'left' })
              .toBuffer()
          : await sharp({
              create: {
                width: cellW,
                height: cellH,
                channels: 3,
                background: issue.s,
              },
            })
              .png()
              .toBuffer();
        cells.push({ input, left, top });
      }
    }),
  );

  const body = await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 3,
      background: '#ffffff',
    },
  })
    .composite(cells)
    .webp({ quality: 80 })
    .toBuffer();

  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': IMMUTABLE,
      'X-Robots-Tag': 'noindex',
    },
  });
}
