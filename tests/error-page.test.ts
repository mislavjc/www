import assert from 'node:assert/strict';
import { afterEach, it, vi } from 'vite-plus/test';

import worker, { type Env } from '../worker/index';

const request = (path: string, init?: RequestInit) =>
  new Request(`https://mislavjc.com${path}`, init);

const failed: Env = {
  STAGE: 'production',
  ASSETS: {
    async fetch() {
      throw new Error('private details');
    },
  },
};

afterEach(() => vi.restoreAllMocks());

it('recovers from an unavailable asset binding without a second fetch', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const response = await worker.fetch(request('/passport'), failed);
  assert.equal(response.status, 500);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const html = await response.text();
  assert.match(html, /500 — Server error/);
  assert.match(html, /href="">Try again/);
  assert.match(html, /href="\/">Back to the room/);
  assert.doesNotMatch(html, /private details|_app\/|room\.glb/);
  const head = await worker.fetch(request('/', { method: 'HEAD' }), failed);
  assert.equal(head.status, 500);
  assert.equal(head.body, null);
});

it('replaces a returned page failure but not a non-page response', async () => {
  const env = {
    ...failed,
    ASSETS: {
      fetch: async () => new Response('upstream', { status: 500 }),
    },
  };
  const response = await worker.fetch(request('/photography'), env);
  assert.equal(response.status, 500);
  assert.match(await response.text(), /500 — Server error/);
  for (const req of [
    request('/theme.js'),
    request('/about.md'),
    request('/api/other'),
    request('/other', { method: 'POST' }),
    request('/other', { headers: { accept: 'text/markdown' } }),
    request('/other', { headers: { 'sec-fetch-dest': 'image' } }),
  ]) {
    assert.equal(await (await worker.fetch(req, env)).text(), 'upstream');
  }
});
