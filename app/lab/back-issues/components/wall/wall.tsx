import { runs } from '../../lib/data';

import { firstCount, firstCss, wallHtml, wallItems } from './cards';

const items = wallItems(runs);
const first = wallHtml(items.slice(0, firstCount(items)));

/**
 * Narrows the server's first screen to the URL's filter before it paints
 * (firstCss), and holds the wall's height until the client renders the rest.
 */
const PREHIDE =
  '(function(){if(!location.search)return;var c=(' +
  firstCss.toString() +
  ")(location.search);if(c)document.head.insertAdjacentHTML('beforeend','<style id=bi-prehide>'+c+'#bi-rest{min-height:100vh}</style>')})()";

/**
 * The wall: the oldest years as server HTML, enough for the first screen,
 * and an empty #bi-rest the client fills from the run data without React
 * (components/wall/client.ts). Both use the same card template.
 */
export const Wall = () => (
  <div id="bi-wall" tabIndex={-1} className="flex flex-col gap-8">
    <script dangerouslySetInnerHTML={{ __html: PREHIDE }} />
    <p id="bi-wall-help" className="bi-sr">
      Use arrow keys to move between covers, Tab to go to the next year.
    </p>
    <div
      id="bi-first"
      className="flex flex-col gap-8"
      dangerouslySetInnerHTML={{ __html: first }}
    />
    <div id="bi-rest" className="flex flex-col gap-8" />
  </div>
);
