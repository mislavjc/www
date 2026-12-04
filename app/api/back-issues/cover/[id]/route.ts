import { coverWidths, findIssue } from 'app/lab/back-issues/lib/data';
import sharp from 'sharp';

import { fetchImage, IMMUTABLE } from '../../ia';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!findIssue(id)) return new Response('Unknown issue', { status: 404 });

  const asked = Number(new URL(request.url).searchParams.get('w') ?? 384);
  const width =
    coverWidths.find((w) => w >= asked) ?? coverWidths[coverWidths.length - 1];

  const source =
    width <= 192
      ? 'https://archive.org/services/img/' + id
      : 'https://archive.org/download/' + id + '/page/cover_w400.jpg';
  const original =
    (await fetchImage(source)) ??
    (await fetchImage('https://archive.org/services/img/' + id));
  if (!original) return new Response('Cover unavailable', { status: 502 });

  const body = await sharp(original)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer();

  return new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': IMMUTABLE,
      'X-Robots-Tag': 'noindex',
    },
  });
}
