import { runs } from '../../lib/data';
import { DEFAULT_SORT } from '../../lib/filters';

import { serverBlurs } from './blurs';
import { BLURRED, firstCss, ordered, wallHtml, wallItems } from './cards';

const items = ordered(wallItems(runs), DEFAULT_SORT);
const first = serverBlurs(items.slice(0, BLURRED)).then((blurs) =>
  wallHtml(items, items.length, blurs),
);

/**
 * Narrows the server's first screen to the URL's filter before it paints
 * (firstCss), and holds the wall's height until the client renders the rest.
 */
const PREHIDE =
  '(function(){if(!location.search)return;var c=(' +
  firstCss.toString() +
  ")(location.search);if(c)document.head.insertAdjacentHTML('beforeend','<style id=bi-prehide>'+c+'#bi-rest{min-height:100vh}</style>')})()";

/**
 * The wall: the default order's first covers as server HTML, and an empty
 * #bi-rest for other sorts. The client fills both from wall.json without
 * React (components/wall/client.ts), with the same card template.
 */
export const Wall = async () => (
  <div id="bi-wall" tabIndex={-1} className="flex flex-col gap-8">
    <script dangerouslySetInnerHTML={{ __html: PREHIDE }} />
    <p id="bi-wall-help" className="bi-sr">
      Use arrow keys to move between covers. Tab leaves the group.
    </p>
    <div
      id="bi-first"
      className="flex flex-col gap-8"
      dangerouslySetInnerHTML={{ __html: await first }}
    />
    <div id="bi-rest" className="flex flex-col gap-8" />
  </div>
);
