import { loadPhoto, WIDTHS } from 'app/lab/swaps/photo-source';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const asked = Number(new URL(request.url).searchParams.get('w'));
  const width = WIDTHS.find((w) => w >= asked) ?? WIDTHS[WIDTHS.length - 1];

  const photo = await loadPhoto(slug, width);
  if (!photo) {
    return new Response('The ad is gone, and so is the photo.', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600',
      },
    });
  }

  return new Response(new Uint8Array(photo), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control':
        'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800',
    },
  });
}
