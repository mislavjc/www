import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { it } from 'vite-plus/test';

import { SITES } from '../worker/proxy';

const script = readFileSync(
  new URL('../public/__site-sw.js', import.meta.url),
  'utf8',
);

it('recognizes every Worker project when opening a proxied document', () => {
  const identify: (path: string) => string | null = runInNewContext(
    `${script}\nidOf`,
    {
      self: { addEventListener() {} },
    },
  );
  for (const id of Object.keys(SITES)) {
    assert.equal(identify(`/__site/${id}/`), id);
    assert.equal(identify(`/__site/${id}/nested/page/`), id);
  }
  assert.equal(identify('/__site/unknown/'), null);
});

it('routes nested assets and links from a Logokod client back to its own proxy', async () => {
  const origin = 'https://preview.example';
  let handle!: (event: object) => void;
  runInNewContext(script, {
    URL,
    Headers,
    Response,
    location: { origin },
    self: {
      addEventListener(type: string, listener: typeof handle) {
        if (type === 'fetch') handle = listener;
      },
    },
    caches: { open: async () => ({ put() {}, match() {} }) },
    fetch: async (target: string, init: RequestInit) => {
      assert.equal(init.credentials, 'omit');
      const headers = new Headers(init.headers);
      assert.equal(headers.get('authorization'), null);
      assert.equal(headers.get('cookie'), null);
      assert.equal(headers.get('accept'), 'text/html');
      return target;
    },
  });
  let pending!: Promise<unknown>;
  handle({
    request: { url: `${origin}/__site/logokod/`, mode: 'navigate' },
    resultingClientId: 'frame',
    waitUntil(p: Promise<unknown>) {
      pending = p;
    },
  });
  await pending;
  for (const [url, path] of [
    [`${origin}/_astro/logo.webp?v=2`, '/_astro/logo.webp?v=2'],
    ['https://www.logokod.hr/proizvodi/', '/proizvodi/'],
  ]) {
    handle({
      clientId: 'frame',
      request: new Request(url, {
        headers: {
          authorization: 'Bearer test',
          cookie: 'sid=1',
          accept: 'text/html',
        },
      }),
      respondWith(p: Promise<unknown>) {
        pending = p;
      },
    });
    assert.equal(await pending, `/__site/logokod${path}`);
  }
});

it('gives Stoop modules the URL the page asked for, so its entry runs once', async () => {
  const origin = 'https://preview.example';
  let handle!: (event: object) => void;
  runInNewContext(script, {
    URL,
    Headers,
    Response,
    location: { origin },
    self: {
      addEventListener(type: string, listener: typeof handle) {
        if (type === 'fetch') handle = listener;
      },
    },
    caches: { open: async () => ({ put() {}, match() {} }) },
    fetch: async (target: string) =>
      Object.defineProperty(new Response('export {}'), 'url', {
        value: origin + target,
      }),
  });
  let pending!: Promise<unknown>;
  handle({
    request: { url: `${origin}/__site/stoop/`, mode: 'navigate' },
    resultingClientId: 'frame',
    waitUntil(p: Promise<unknown>) {
      pending = p;
    },
  });
  await pending;
  handle({
    clientId: 'frame',
    request: {
      url: `${origin}/assets/index.js`,
      method: 'GET',
      destination: 'script',
      headers: {},
    },
    respondWith(p: Promise<unknown>) {
      pending = p;
    },
  });
  const res = (await pending) as Response;
  // an empty response URL makes the browser use the request's
  assert.equal(res.url, '');
  assert.equal(await res.text(), 'export {}');
});
