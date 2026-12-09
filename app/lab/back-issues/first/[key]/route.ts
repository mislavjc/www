import { allHintKeys, hintHtml } from '../../components/wall/hint';

export const dynamic = 'force-static';
export const dynamicParams = false;

/** Every run in every decade, empty ones too, so no filtered URL fetches a 404. */
export const generateStaticParams = () => allHintKeys().map((key) => ({ key }));

/**
 * A run or decade filter's first screen as card HTML, for a filtered URL
 * that reached the plain page (a soft navigation, or a missed rewrite): the
 * wall's head script fetches it and shows it before any script loads.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) =>
  new Response(await hintHtml((await params).key), {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
