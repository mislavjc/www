import assert from 'node:assert/strict';
import { afterEach, describe, it, vi } from 'vite-plus/test';

import worker, { type Env } from '../worker/index';
import {
  proxy,
  rewriteHtml,
  rewriteLocation,
  siteOf,
  upstreamUrl,
} from '../worker/proxy';

const ORIGIN = 'https://mislavjc.com';

it('disables the archive title blend before Chrome can paint a Photography iframe into the monitor', () => {
  const html =
    '<head><style>#title{color:white;mix-blend-mode:difference}</style></head>';
  const result = rewriteHtml(html, 'photography');
  assert.match(
    result,
    /#title\{mix-blend-mode:normal!important;color:CanvasText!important/,
  );
  assert.ok(result.indexOf('normal!important') < result.indexOf('difference'));
  assert.ok(!rewriteHtml(html, 'doseg').includes('normal!important'));
});

it('isolates gallery modules from the old four-hour cache, including relative imports', async () => {
  const html =
    '<head><link href="/gallery/about.js"><script src="/gallery/main.js"></script></head>';
  const rewritten = rewriteHtml(html, 'photography');
  const base = '/__site/photography/__gallery/';
  assert.ok(rewritten.includes(`src="${base}main.js"`));
  assert.ok(rewritten.includes(`href="${base}about.js"`));
  assert.ok(!rewriteHtml(html, 'doseg').includes(base));
  const imported = new URL('./about.js', ORIGIN + base + 'main.js');
  const req = new Request(imported);
  const response = await proxy(req, siteOf(req)!, async (url) => {
    assert.equal(url, 'https://photos.mislavjc.com/gallery/about.js');
    return new Response('export {}', {
      headers: { 'cache-control': 'public, max-age=14400' },
    });
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(await response.text(), 'export {}');
});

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

it('keeps Rack covers on the archive host without admitting third-party hosts', () => {
  const path = '/api/cover/Amazing_Stories_v01n01_1926-04_Team-DPP?w=192';
  assert.deepEqual(siteOf(new Request(`${ORIGIN}/__site/rack${path}`)), {
    id: 'rack',
    path,
  });
  assert.equal(
    upstreamUrl('rack', path).url,
    `https://rack.mislavjc.com${path}`,
  );
  assert.equal(
    upstreamUrl('rack', '/__host/iiif.archive.org/image').origin,
    'https://rack.mislavjc.com',
  );
});

describe('Stoop', () => {
  it('refuses writes before they reach stoop.run, also when they escape the prefix', async () => {
    let calls = 0;
    const fetcher = (async () => {
      calls++;
      return new Response('ok');
    }) as typeof fetch;
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'])
      for (const req of [
        request('/__site/stoop/api/anon/projects', { method }),
        request('/api/projects/demo/deploy', {
          method,
          headers: { referer: `${ORIGIN}/__site/stoop/` },
        }),
      ]) {
        const site = siteOf(req)!;
        assert.equal(site.id, 'stoop');
        assert.equal((await proxy(req, site, fetcher)).status, 405);
      }
    assert.equal(calls, 0);
    const page = request('/__site/stoop/about');
    assert.equal((await proxy(page, siteOf(page)!, fetcher)).status, 200);
    assert.equal(calls, 1);
  });

  it('never serves a deployed site from this origin', () => {
    assert.equal(
      upstreamUrl('stoop', '/__host/someone.stoop.run/').url,
      'https://stoop.run/__host/someone.stoop.run/',
    );
  });

  it('sends its actions to stoop.run before its own scripts run', () => {
    const page = '<head><script src="/app.js"></script></head>';
    const html = rewriteHtml(page, 'stoop');
    assert.ok(html.indexOf('https://stoop.run') < html.indexOf('/app.js'));
    assert.ok(!rewriteHtml(page, 'rack').includes('stoop.run'));
  });
});

describe('Ferry', () => {
  it('keeps the CSP, navigation, artwork and downloads inside the Ferry prefix', () => {
    const html = rewriteHtml(
      `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'"><script src="/preview.js"></script></head><source srcset="/phone.webp"><a href="/changelog">Changelog</a><a href="/updates/Ferry.dmg" download>Download</a><a href="https://ferry.mislavjc.com/">Home</a><a href="//example.com/">Outside</a>`,
      'ferry',
    );
    assert.match(html, /default-src 'self'/);
    assert.doesNotMatch(html, /history\.replaceState/);
    for (const path of [
      'preview.js',
      'phone.webp',
      'changelog',
      'updates/Ferry.dmg',
      '',
    ]) {
      assert.ok(html.includes(`="/__site/ferry/${path}"`));
    }
    assert.ok(html.includes('href="//example.com/"'));
  });

  it('scopes the nested demo to a Ferry frame without claiming the portfolio route', async () => {
    const demo = '/demo/?view=library';
    const req = (referer: string) =>
      request(demo, {
        headers: { referer, 'sec-fetch-dest': 'iframe' },
      });
    const redirect = await worker.fetch(req(`${ORIGIN}/__site/ferry/`), env());
    assert.equal(redirect.status, 307);
    assert.equal(
      redirect.headers.get('location'),
      `${ORIGIN}/__site/ferry${demo}`,
    );
    assert.equal(redirect.headers.get('x-robots-tag'), 'noindex');
    for (const ref of [
      `${ORIGIN}/ferry`,
      'https://other.example/__site/ferry/',
    ]) {
      assert.equal((await worker.fetch(req(ref), env())).status, 404);
    }
    assert.equal(
      upstreamUrl('ferry', '/demo/app_bg.wasm').url,
      'https://ferry.mislavjc.com/demo/app_bg.wasm',
    );
    assert.equal(
      upstreamUrl('ferry', '/__host/photos.mislavjc.com/x').origin,
      'https://ferry.mislavjc.com',
    );
  });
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
  it('discards upstream cookies even on redirects', async () => {
    const res = await proxy(
      request('/__site/stamped/'),
      { id: 'stamped', path: '/' },
      async () =>
        new Response(null, {
          status: 302,
          headers: {
            'set-cookie': 'sid=1; Domain=.stamped.today; Path=/app; HttpOnly',
            location: '/app',
          },
        }),
    );
    assert.equal(res.headers.get('set-cookie'), null);
    assert.equal(res.headers.get('location'), '/__site/stamped/app');
  });

  it('keeps same-site redirects on the proxy', () => {
    assert.equal(
      rewriteLocation(
        '/login?next=1',
        'https://www.acj-aims.hr/app',
        'acj',
        'https://www.acj-aims.hr',
      ),
      '/__site/acj/login?next=1',
    );
    assert.equal(
      rewriteLocation(
        'https://github.com/x',
        'https://www.acj-aims.hr/',
        'acj',
        'https://www.acj-aims.hr',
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
  it('drops frame headers and credentials in both directions while rewriting HTML', async () => {
    let seen: Request | undefined;
    const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = new Request(input, init);
      const headers = new Headers({
        'content-type': 'text/html; charset=utf-8',
        'x-frame-options': 'DENY',
        'content-security-policy': "frame-ancestors 'none'",
        'www-authenticate': 'Basic realm="upstream"',
        'clear-site-data': '"cookies"',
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
          Authorization: 'Bearer test',
          'proxy-authorization': 'Basic test',
          'accept-language': 'hr',
          'cf-connecting-ip': '1.2.3.4',
        },
      }),
      { id: 'doseg', path: '/a' },
      fetcher,
    );

    assert.equal(seen?.url, 'https://doseg.hr/a');
    assert.equal(seen?.headers.get('referer'), 'https://doseg.hr/');
    assert.equal(seen?.headers.get('cookie'), null);
    assert.equal(seen?.headers.get('authorization'), null);
    assert.equal(seen?.headers.get('proxy-authorization'), null);
    assert.equal(seen?.headers.get('accept-language'), 'hr');
    assert.equal(seen?.headers.get('cf-connecting-ip'), null);
    assert.equal(res.headers.get('x-frame-options'), null);
    assert.equal(res.headers.get('content-security-policy'), null);
    assert.deepEqual(res.headers.getSetCookie(), []);
    assert.equal(res.headers.get('www-authenticate'), null);
    assert.equal(res.headers.get('clear-site-data'), null);
    const body = await res.text();
    assert.ok(body.includes('history.replaceState'));
    assert.ok(body.includes('<a href="/a">'));
  });

  it('answers 502 when the site is unreachable', async () => {
    const fetcher = (async () => {
      throw new Error('down');
    }) as typeof fetch;
    const res = await proxy(
      request('/__site/acj/'),
      { id: 'acj', path: '/' },
      fetcher,
    );
    assert.equal(res.status, 502);
  });
});

describe('worker', () => {
  it('sends old Cadro links to the projects', async () => {
    for (const path of ['/cadro', '/cadro/']) {
      const res = await worker.fetch(request(path), env());
      assert.equal(res.status, 301);
      assert.equal(res.headers.get('location'), `${ORIGIN}/photography`);
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps HTML, Markdown, error pages and redirects private off the production origin', async () => {
    for (const [stage, host] of [
      ['pr-15', ORIGIN],
      ['production', 'https://portfolio.mislavjc.workers.dev'],
      ['production', 'https://www.mislavjc.com'],
      ['production', 'https://mislavjc.com.example.org'],
      ['production', 'http://mislavjc.com'],
      ['production', ORIGIN],
    ]) {
      for (const [path, accept, status] of [
        ['/', 'text/html', 200],
        ['/about', 'text/markdown', 200],
        ['/about.md', '*/*', 200],
        ['/missing', 'text/markdown', 404],
        ['/missing', 'text/html', 404],
        ['/about', 'application/json', 406],
        ['/projects', '*/*', 301],
      ] as const) {
        const res = await worker.fetch(
          new Request(host + path, { headers: { accept } }),
          env(stage),
        );
        assert.equal(res.status, status);
        assert.equal(
          res.headers.get('x-robots-tag'),
          stage === 'production' && host === ORIGIN ? null : 'noindex',
        );
      }
    }
  });

  it('only proxies analytics script and events on the production apex', async () => {
    const upstream = vi.fn(async () => new Response('tracked'));
    vi.stubGlobal('fetch', upstream);
    for (const [stage, host] of [
      ['production', 'https://portfolio.mislavjc.workers.dev'],
      ['pr-15', ORIGIN],
    ]) {
      const off = env(stage);
      const script = await worker.fetch(new Request(host + '/js/pa.js'), off);
      assert.equal(await script.text(), '');
      assert.equal(script.headers.get('cache-control'), 'no-store');
      const event = await worker.fetch(
        new Request(host + '/api/event', { method: 'POST' }),
        off,
      );
      assert.equal(event.status, 202);
    }
    assert.equal(upstream.mock.calls.length, 0);
    assert.equal(
      await (
        await worker.fetch(request('/js/pa.js'), env('production'))
      ).text(),
      'tracked',
    );
    assert.equal(
      await (
        await worker.fetch(
          request('/api/event', { method: 'POST' }),
          env('production'),
        )
      ).text(),
      'tracked',
    );
    assert.equal(upstream.mock.calls.length, 2);
  });

  it('strips credentials on escaped requests routed through a service binding too', async () => {
    const res = await worker.fetch(
      request('/nested', {
        headers: {
          referer: `${ORIGIN}/__site/logokod/`,
          cookie: 'portfolio=1',
          authorization: 'Bearer test',
        },
      }),
      {
        ...env('production'),
        LOGOKOD: {
          fetch: async (req) => {
            assert.equal(req.headers.has('cookie'), false);
            assert.equal(req.headers.has('authorization'), false);
            return new Response('nested', {
              headers: { 'set-cookie': 'sid=1; Path=/' },
            });
          },
        },
      },
    );
    assert.equal(await res.text(), 'nested');
    assert.equal(res.headers.has('set-cookie'), false);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  });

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
