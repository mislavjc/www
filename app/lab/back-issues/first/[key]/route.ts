import { serverBlurs } from '../../components/wall/blurs';
import {
  groupHtml,
  HINT,
  hintCards,
  ordered,
  wallItems,
} from '../../components/wall/cards';
import { runs } from '../../lib/data';
import { DEFAULT_SORT, decadeOf } from '../../lib/filters';

export const dynamic = 'force-static';
export const dynamicParams = false;

const items = ordered(wallItems(runs), DEFAULT_SORT);

/** Each run, each decade and each run in a decade with issues, to its matches in the default order. */
const byKey = new Map<string, typeof items>();
for (const item of items) {
  const run = item.run.slug;
  const decade = decadeOf(item.issue.y);
  for (const key of [run, decade, run + '_' + decade]) {
    const list = byKey.get(key) ?? [];
    list.push(item);
    byKey.set(key, list);
  }
}

const decades = new Set(items.map((item) => decadeOf(item.issue.y)));

/** Every run in every decade, empty ones too, so no filtered URL fetches a 404. */
export const generateStaticParams = () =>
  [
    ...new Set([
      ...byKey.keys(),
      ...runs.flatMap((run) =>
        [...decades].map((decade) => run.slug + '_' + decade),
      ),
    ]),
  ].map((key) => ({ key }));

/**
 * A run or decade filter's first screen as card HTML: the wall's head script
 * fetches it for a filtered URL and shows it before any script loads, so
 * the covers a filter lands on don't wait on the app and wall.json.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) => {
  const list = byKey.get((await params).key) ?? [];
  if (!list.length) return new Response('');
  const first = list.slice(0, HINT);
  const blurs = await serverBlurs(first);
  return new Response(groupHtml(0, list.length, hintCards(first, blurs)), {
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
};
