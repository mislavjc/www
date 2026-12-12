import assert from 'node:assert/strict';
import { describe, it } from 'vite-plus/test';

import { href, parse, roomPlace, same, SITES } from '../src/places';

describe('Projects camera', () => {
  it('keeps the phone at the desk across project routes without rewriting history destinations', () => {
    const desk = parse(new URL('https://mislavjc.com/'));
    for (const tab of SITES) {
      const route = parse(new URL(`https://mislavjc.com/${tab}`));
      assert.ok(same(roomPlace(route, true), desk));
      assert.equal(href(route), `/${tab}`);
      assert.equal(roomPlace(route, false), route);
    }
  });

  it('still moves the phone camera to physical objects', () => {
    for (const path of ['/', '/top-artists/3', '/passport', '/photographs/2']) {
      const route = parse(new URL(`https://mislavjc.com${path}`));
      assert.equal(roomPlace(route, true), route);
    }
  });
});
