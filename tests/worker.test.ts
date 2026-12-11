import assert from 'node:assert/strict';
import { describe, it } from 'vite-plus/test';

import worker, { type Env } from '../worker/index';
import {
  proxy,
  rewriteCookie,
  rewriteHtml,
  rewriteLocation,
  siteOf,
  upstreamUrl,
} from '../worker/proxy';

const ORIGIN = 'https://mislavjc.com';

const request = (path: string, init: RequestInit = {}) =>
  new Request(`${ORIGIN}${path}`, init);

const assets = (files: Record<string, string>): Env['ASSETS'] => ({
  fetch: async (req: Request) => {
    const { pathname } = new URL(req.url);
    const direct = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
    const key = direct in files ? direct : `${direct}/index.html`;
    const body = files[key];
    if (body === undefined) {
      return new Response('<h1>Not found</h1>', {
        status: 404,
        headers: { 'content-type': 'text/html' },
      });
    }
    const type = key.endsWith('.md')
      ? 'text/markdown'
      : key.endsWith('.html')
        ? 'text/html; charset=utf-8'
        : 'application/octet-stream';
    return new Response(body, { headers: { 'content-type': type } });
  },
});

const env = (stage = 'pr-1'): Env => ({
  STAGE: stage,
  ASSETS: assets({
    '/index.html': '<html>room</html>',
    '/index.md': '# Home',
    '/about/index.html': '<html>about</html>',
    '/about.md': '# About',
  }),
});

describe('siteOf', () => {
  it('reads the site and path from the proxy prefix', () => {
    assert.deepEqual(siteOf(request('/__site/doseg/map?x=1')), {
      id: 'doseg',
      path: '/map?x=1',
    });
    assert.deepEqual(siteOf(request('/__site/stamped')), {
      id: 'stamped',
      path: '/',
    });
  });

  it('rejects unknown sites', () => {
    assert.equal(siteOf(request('/__site/evil/')), null);
  });

  it('routes an escaped request back by a same-origin Referer', () => {
    const escaped = request('/_next/static/app.js', {
      headers: { referer: `${ORIGIN}/__site/stamped/artist/1` },
    });
    assert.deepEqual(siteOf(escaped), {
      id: 'stamped',
      path: '/_next/static/app.js',
    });
  });

  it('ignores a Referer from another origin', () => {
    const foreign = request('/x.js', {
      headers: { referer: 'https://example.com/__site/stamped/' },
    });
    assert.equal(siteOf(foreign), null);
  });
});

describe('rewriteHtml', () => {
  it('injects the pre-boot script first in <head>', () => {
    const html = rewriteHtml('<html><head lang="en"><title>x</title>', 'doseg');
    assert.match(html, /<head lang="en"><script>history\.replaceState/);
    assert.ok(html.indexOf('<script>') < html.indexOf('<title>'));
  });

  it("keeps links to the site's own origin on the proxy", () => {
    const html = rewriteHtml(
      '<head></head><a href="https://www.acj-aims.hr/kontakt">k</a><a href="https://example.com/">e</a>',
      'acj',
    );
    assert.ok(html.includes('<a href="/kontakt">'));
    assert.ok(html.includes('href="https://example.com/"'));
  });
});

describe('header rewrites', () => {
  it('pins cookies to this origin', () => {
    assert.equal(
      rewriteCookie('sid=1; Domain=.stamped.today; Path=/app; HttpOnly'),
      'sid=1; HttpOnly; Path=/',
    );
  });

  it('keeps same-site redirects on the proxy', () => {
    assert.equal(
      rewriteLocation(
        '/login?next=1',
        'https://cadro.us/app',
        'cadro',
        'https://cadro.us',
      ),
      '/__site/cadro/login?next=1',
    );
    assert.equal(
      rewriteLocation(
        'https://github.com/x',
        'https://cadro.us/',
        'cadro',
        'https://cadro.us',
      ),
      'https://github.com/x',
    );
  });

  it("follows /__host/ only to the site's own subdomains", () => {
    assert.deepEqual(
      upstreamUrl('stamped', '/__host/api.stamped.today/v1/me'),
      {
        origin: 'https://api.stamped.today',
        url: 'https://api.stamped.today/v1/me',
      },
    );
    assert.equal(
      upstreamUrl('stamped', '/__host/evil.com/x').url,
      'https://stamped.today/__host/evil.com/x',
    );
  });
});

describe('proxy', () => {
  it('drops frame headers, rewrites HTML and cookies, and never forwards our origin', async () => {
    let seen: Request | undefined;
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = new Request(input, init);
      const headers = new Headers({
        'content-type': 'text/html; charset=utf-8',
        'x-frame-options': 'DENY',
        'content-security-policy': "frame-ancestors 'none'",
      });
      headers.append('set-cookie', 'a=1; Domain=doseg.hr');
      headers.append('set-cookie', 'b=2; Path=/x');
      return new Response('<head></head><a href="https://doseg.hr/a">a</a>', {
        headers,
      });
    }) as typeof fetch;

    const res = await proxy(
      request('/__site/doseg/a', {
        headers: {
          referer: `${ORIGIN}/doseg`,
          cookie: 'a=1',
          'cf-connecting-ip': '1.2.3.4',
        },
      }),
      { id: 'doseg', path: '/a' },
      fetcher,
    );

    assert.equal(seen?.url, 'https://doseg.hr/a');
    assert.equal(seen?.headers.get('referer'), 'https://doseg.hr/');
    assert.equal(seen?.headers.get('cookie'), 'a=1');
    assert.equal(seen?.headers.get('cf-connecting-ip'), null);
    assert.equal(res.headers.get('x-frame-options'), null);
    assert.equal(res.headers.get('content-security-policy'), null);
    assert.deepEqual(res.headers.getSetCookie(), [
      'a=1; Path=/',
      'b=2; Path=/',
    ]);
    const body = await res.text();
    assert.ok(body.includes('history.replaceState'));
    assert.ok(body.includes('<a href="/a">'));
  });

  it('answers 502 when the site is unreachable', async () => {
    const fetcher = (async () => {
      throw new Error('down');
    }) as typeof fetch;
    const res = await proxy(
      request('/__site/cadro/'),
      { id: 'cadro', path: '/' },
      fetcher,
    );
    assert.equal(res.status, 502);
  });
});

describe('worker', () => {
  it('serves the prerendered page with Vary: Accept and a Markdown link', async () => {
    const res = await worker.fetch(request('/about'), env());
    assert.equal(await res.text(), '<html>about</html>');
    assert.equal(res.headers.get('vary'), 'Accept');
    assert.match(res.headers.get('link') ?? '', /about\.md/);
  });

  it('negotiates Markdown by Accept and by the .md URL', async () => {
    const byAccept = await worker.fetch(
      request('/about', { headers: { accept: 'text/markdown' } }),
      env(),
    );
    assert.equal(await byAccept.text(), '# About');
    assert.match(byAccept.headers.get('content-type') ?? '', /text\/markdown/);

    const byUrl = await worker.fetch(request('/index.md'), env());
    assert.equal(await byUrl.text(), '# Home');
  });

  it('answers 406 when every representation is refused', async () => {
    const res = await worker.fetch(
      request('/about', { headers: { accept: 'application/json' } }),
      env(),
    );
    assert.equal(res.status, 406);
  });

  it('marks every non-production stage noindex', async () => {
    const preview = await worker.fetch(request('/'), env('pr-12'));
    assert.equal(preview.headers.get('x-robots-tag'), 'noindex');
    const production = await worker.fetch(request('/'), env('production'));
    assert.equal(production.headers.get('x-robots-tag'), null);
  });

  it('serves an empty analytics script outside production', async () => {
    const res = await worker.fetch(request('/js/pa.js'), env('pr-12'));
    assert.equal(await res.text(), '');
  });

  it('redirects the old routes', async () => {
    const res = await worker.fetch(request('/projects'), env());
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), `${ORIGIN}/photography`);
  });

  it('reaches Logokod through its service binding', async () => {
    let seen = '';
    const res = await worker.fetch(request('/__site/logokod/proizvodi/'), {
      ...env(),
      LOGOKOD: {
        fetch: async (req: Request) => {
          seen = req.url;
          return new Response('<head></head>', {
            headers: { 'content-type': 'text/html' },
          });
        },
      },
    });
    assert.match(seen, /logokod-web-website-production.*\/proizvodi\/$/);
    assert.ok((await res.text()).includes('history.replaceState'));
  });

  it('404s unknown proxy ids without calling out', async () => {
    const res = await worker.fetch(request('/__site/nope/'), env());
    assert.equal(res.status, 404);
  });
});
