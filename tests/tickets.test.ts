import assert from 'node:assert/strict';
import { it } from 'vite-plus/test';

import { concerts } from '../lib/data';
import { href, parent, parse, stepTicket } from '../src/places';
import { showLabel, shows } from '../src/tickets/shows';

it('every concert is reachable by URL and by cycling the stack in either direction', () => {
  assert.equal(concerts.length, 19);
  assert.equal(shows.length, 22);
  for (const [i, concert] of shows.entries()) {
    const ticket = parse(new URL(`https://mislavjc.com/shows/${i + 1}`));
    assert.deepEqual(ticket, { at: 'shows', n: i + 1 });
    assert.deepEqual(parent(ticket), { at: 'table' });
    assert.ok(showLabel(i + 1).includes(concert.artist));
    assert.deepEqual(stepTicket(i === 0 ? shows.length : i, 1), ticket);
    assert.deepEqual(stepTicket(((i + 1) % shows.length) + 1, -1), ticket);
  }
  for (const path of ['', '0', '1', '3.5', '23', 'invalid']) {
    assert.equal(
      href(parse(new URL(`https://mislavjc.com/shows/${path}`))),
      '/shows',
    );
  }
});
