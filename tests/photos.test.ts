import assert from 'node:assert/strict';
import { afterEach, describe, it, vi } from 'vite-plus/test';

import { countryName, supportsStamp } from '../src/photos';
import { loadCountryPhotos, loadPhotos } from '../src/photos/archive';
import countries from '../src/photos/countries.json';
import trails from '../src/photos/trails.json';

const shot = (id: string) => ({
  id,
  w: 800,
  h: 600,
  date: '2026-04-05T19:52:21.960-07:00',
  other: 'ignored',
});

describe('Public gallery', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses gallery order and only exposes photo fields', async () => {
    const input = [...trails.USA, trails.JPN[0]].map(shot);
    input[0].date = '2022-06-01';
    const fetch = vi.fn(async () => Response.json([shot('../'), ...input]));
    vi.stubGlobal('fetch', fetch);
    const [photos, japan] = await Promise.all([
      loadPhotos(),
      loadCountryPhotos('JPN'),
    ]);
    assert.equal(fetch.mock.calls.length, 1);
    assert.deepEqual(
      photos.map((p) => p.id),
      trails.USA,
    );
    const { id, date } = input[0];
    assert.deepEqual(photos[0], {
      id,
      date,
      width: 800,
      height: 600,
      href: `https://photography.mislavjc.com/photo/${id}`,
      src: `https://r2.photos.mislavjc.com/variants/grid/webp/480/${id}.webp`,
    });
    assert.deepEqual(
      japan.map((p) => p.id),
      [trails.JPN[0]],
    );
  });

  it('limits trails to supported stamps and unique, verified IDs', async () => {
    assert.deepEqual(Object.keys(countries), Object.keys(trails));
    const ids = Object.values(trails).flat();
    assert.equal(new Set(ids).size, ids.length);
    for (const trail of Object.values(trails)) {
      assert.ok(trail.length > 0 && trail.length <= 12);
    }
    assert.equal(countryName('HRV'), 'Croatia');
    assert.equal(supportsStamp('HRV'), true);
    assert.equal(supportsStamp('constructor'), false);
    assert.deepEqual(await loadCountryPhotos('XYZ'), []);
  });

  it('allows retries after unavailable or malformed responses', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    await assert.rejects(loadPhotos(), /503/);
    await assert.rejects(loadPhotos(), /Invalid gallery/);
    assert.deepEqual(await loadPhotos(), []);
  });
});
