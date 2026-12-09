import { runs } from '../../lib/data';
import { DEFAULT_SORT } from '../../lib/filters';

import { serverBlurs } from './blurs';
import {
  BLURRED,
  firstCss,
  HINT_URL,
  ordered,
  WALL_URL,
  wallHtml,
  wallItems,
} from './cards';

const items = ordered(wallItems(runs), DEFAULT_SORT);
const first = serverBlurs(items.slice(0, BLURRED)).then((blurs) =>
  wallHtml(items, items.length, blurs),
);

type HeadWindow = Window & {
  __biKey?: string;
  __biWall?: Promise<Response>;
  __biHint?: Promise<Response>;
};

/**
 * Starts the wall's fetches as early as the page allows; idempotent, as it
 * runs twice: from an async script React hoists into the head (which
 * doesn't wait on the stylesheets) and again from the wall's inline script.
 * A run or decade filter in the default order gets its first screen from
 * first/[key] at high priority, wall.json behind it at low; other filtered
 * URLs start wall.json at high priority, since their first screen waits on
 * it. Self-contained.
 */
const start = (wallUrl: string, hintUrl: string) => {
  const w = window as HeadWindow;
  if (w.__biKey !== undefined) return;
  const search = location.search;
  const params = new URLSearchParams(search);
  const run = params.get('run') ?? '';
  const decade = params.get('decade') ?? '';
  const sort = params.get('sort');
  const key =
    search &&
    !(params.get('q') ?? '').trim() &&
    (!sort || sort === 'mixed') &&
    /^[a-z0-9-]*$/.test(run) &&
    /^(\d{3}0s)?$/.test(decade)
      ? [run, decade].filter(Boolean).join('_')
      : '';
  w.__biKey = key;
  if (key)
    w.__biHint = fetch(hintUrl + key, { priority: 'high' } as RequestInit);
  w.__biWall = fetch(wallUrl, {
    priority: search && !key ? 'high' : 'low',
  } as RequestInit);
};

/**
 * The wall's inline script, before the covers parse. A run or decade filter
 * in the default order hides the server's covers and shows its own first
 * screen from first/[key] instead, before any script loads. Other filtered
 * URLs narrow the server's covers to the filter (firstCss). Either way the
 * wall's height holds until the client renders the rest. Self-contained.
 */
const head = (begin: () => void, narrow: (search: string) => string) => {
  begin();
  const search = location.search;
  if (!search) return;
  const w = window as HeadWindow;
  const key = w.__biKey;
  const css = narrow(search);
  const hold = '#bi-rest{min-height:100vh}';
  if (!css && !key) return;
  const style = document.createElement('style');
  style.id = 'bi-prehide';
  style.textContent = (key ? '#bi-first{display:none}' : css) + hold;
  document.head.append(style);
  if (!key || !w.__biHint) return;
  const fallback = () => {
    if (style.textContent === '#bi-first{display:none}' + hold)
      style.textContent = css + hold;
  };
  w.__biHint
    .then((response) => (response.ok ? response.text() : ''))
    .then((html) => {
      const show = () => {
        const slot = document.getElementById('bi-hint');
        if (
          slot &&
          html &&
          style.isConnected &&
          !slot.hasAttribute('data-done')
        )
          slot.innerHTML = html;
        else fallback();
      };
      if (document.getElementById('bi-hint')) show();
      else document.addEventListener('DOMContentLoaded', show);
    })
    .catch(fallback);
};

const START =
  '(' +
  start.toString() +
  ')(' +
  JSON.stringify(WALL_URL) +
  ',' +
  JSON.stringify(HINT_URL) +
  ')';

const HEAD =
  '(' +
  head.toString() +
  ')(function(){' +
  START +
  '},' +
  firstCss.toString() +
  ')';

/**
 * The wall: the default order's first covers as server HTML, and an empty
 * #bi-rest for other sorts. The client fills both from wall.json without
 * React (components/wall/client.ts), with the same card template.
 */
export const Wall = async () => (
  <div id="bi-wall" tabIndex={-1} className="flex flex-col gap-8">
    <script async src={'data:text/javascript,' + encodeURIComponent(START)} />
    <script dangerouslySetInnerHTML={{ __html: HEAD }} />
    <p id="bi-wall-help" className="bi-sr">
      Use arrow keys to move between covers. Tab leaves the group.
    </p>
    <div
      id="bi-hint"
      className="contents"
      dangerouslySetInnerHTML={{ __html: '' }}
    />
    <div
      id="bi-first"
      className="flex flex-col gap-8"
      dangerouslySetInnerHTML={{ __html: await first }}
    />
    <div id="bi-rest" className="flex flex-col gap-8" />
  </div>
);
