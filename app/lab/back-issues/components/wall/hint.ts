import { runs } from '../../lib/data';
import { DEFAULT_SORT, decadeOf } from '../../lib/filters';

import { serverBlurs } from './blurs';
import { groupHtml, HINT, hintCards, ordered, wallItems } from './cards';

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

/** Every filter key with issues. */
export const hintKeys = () => [...byKey.keys()];

/** Every run in every decade too, empty ones included. */
export const allHintKeys = () => {
  const decades = new Set(items.map((item) => decadeOf(item.issue.y)));
  return [
    ...new Set([
      ...byKey.keys(),
      ...runs.flatMap((run) =>
        [...decades].map((decade) => run.slug + '_' + decade),
      ),
    ]),
  ];
};

/**
 * A run or decade filter's first screen as card HTML, the same cards the
 * client builds; empty when the filter matches nothing.
 */
export const hintHtml = async (key: string) => {
  const list = byKey.get(key) ?? [];
  if (!list.length) return '';
  const first = list.slice(0, HINT);
  return groupHtml(0, list.length, hintCards(first, await serverBlurs(first)));
};

/** How many issues a filter key matches. */
export const hintCount = (key: string) => byKey.get(key)?.length ?? 0;
