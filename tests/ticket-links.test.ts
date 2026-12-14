import assert from 'node:assert/strict';
import { it } from 'vite-plus/test';

import { parse } from '../src/places';
import { shows, ticketPath } from '../src/tickets/shows';

it('resolves every artist permalink to its own ticket, including repeat acts and shared bills', () => {
  for (const [i, show] of shows.entries()) {
    const path = ticketPath(show);
    assert.match(path, /^\/shows\/[a-z0-9-]+-\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(parse(new URL(path, 'https://mislavjc.com')), {
      at: 'shows',
      n: i + 1,
    });
  }
});
