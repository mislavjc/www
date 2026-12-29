// The site's Worker. Static files under the asset directories never reach it (alchemy.run.ts excludes them from
// runWorkerFirst); everything else comes here first:
//   /__site/<id>/*   same-origin proxy for the project sites shown on the monitor (worker/proxy.ts)
//   /js/pa.js, /api/event   Plausible, proxied same-origin (production only)
//   Accept: text/markdown or <page>.md   the Markdown representation of a text page
//   everything else  the prerendered HTML from the asset binding, with an escaped proxied request routed back by Referer
import {
  appendVaryAccept,
  notAcceptableBody,
  preferredType,
} from '../lib/accept';
import { renderErrorPage } from '../lib/error-page';
import {
  isMarkdownRoute,
  markdownPath,
  markdownUrl,
  normalizeMarkdownPath,
  SITE_URL,
} from '../lib/site';

import { proxy, type SiteId, siteOf } from './proxy';

export interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  STAGE: string;
  /** Service binding to Logokod's Worker (same account, so it can't be fetched over workers.dev). */
  LOGOKOD?: { fetch: (request: Request) => Promise<Response> };
}

const PLAUSIBLE_SCRIPT = 'https://plausible.io/js/pa-rQLYFqZpljnfroAtP9FyS.js';
const PLAUSIBLE_EVENT = 'https://plausible.io/api/event';

const REDIRECTS: Record<string, string> = {
  '/projects': '/photography',
  '/cadro': '/photography',
  '/cadro/': '/photography',
  '/opengraph-image': '/og-image.jpg',
};

const fetcherFor = (id: SiteId, env: Env): typeof fetch => {
  if (id !== 'logokod') return fetch;
  const binding = env.LOGOKOD;
  if (!binding) return async () => new Response('Not found', { status: 404 });
  return (input, init) => binding.fetch(new Request(input, init));
};

const isVerbatim = (pathname: string) => {
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  return last.includes('.') && !last.endsWith('.md');
};

function isPage(request: Request, { pathname }: URL) {
  const destination = request.headers.get('sec-fetch-dest');
  return (
    (request.method === 'GET' || request.method === 'HEAD') &&
    (!destination || destination === 'document') &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/__site/') &&
    !pathname.endsWith('.md') &&
    (!isVerbatim(pathname) || pathname.endsWith('.html')) &&
    preferredType(request.headers.get('accept')) === 'text/html'
  );
}

function serverError(request: Request, html: boolean) {
  const body = html ? renderErrorPage(500) : 'Internal Server Error';
  return new Response(request.method === 'HEAD' ? null : body, {
    status: 500,
    headers: {
      'content-type': `text/${html ? 'html' : 'plain'}; charset=utf-8`,
      'cache-control': 'no-store',
    },
  });
}

const withHeaders = (response: Response, edit: (headers: Headers) => void) => {
  const out = new Response(response.body, response);
  edit(out.headers);
  return out;
};

async function analytics(
  request: Request,
  url: URL,
  live: boolean,
): Promise<Response | null> {
  if (url.pathname === '/js/pa.js') {
    if (!live) {
      return new Response('', {
        headers: {
          'content-type': 'text/javascript',
          'cache-control': 'no-store',
        },
      });
    }
    const upstream = await fetch(PLAUSIBLE_SCRIPT);
    return withHeaders(upstream, (h) =>
      h.set('cache-control', 'public, max-age=86400'),
    );
  }
  if (url.pathname === '/api/event' && request.method === 'POST') {
    if (!live) return new Response(null, { status: 202 });
    return fetch(PLAUSIBLE_EVENT, {
      method: 'POST',
      body: await request.text(),
      headers: {
        'content-type': request.headers.get('content-type') ?? 'text/plain',
        'user-agent': request.headers.get('user-agent') ?? '',
        'x-forwarded-for': request.headers.get('cf-connecting-ip') ?? '',
      },
    });
  }
  return null;
}

async function markdown(
  request: Request,
  url: URL,
  env: Env,
): Promise<Response | null> {
  const { pathname } = url;
  if (isVerbatim(pathname)) return null;
  const route = normalizeMarkdownPath(pathname);
  const explicit = pathname.endsWith('.md');
  const accept = request.headers.get('accept');
  const chosen = preferredType(accept);
  if (!isMarkdownRoute(route)) return null;
  if (!explicit && chosen === null) {
    return new Response(notAcceptableBody(accept), {
      status: 406,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        vary: 'Accept',
      },
    });
  }
  if (!explicit && chosen !== 'text/markdown') return null;
  const asset = await env.ASSETS.fetch(
    new Request(new URL(markdownPath(route), url), request),
  );
  return withHeaders(asset, (h) => {
    h.set('content-type', 'text/markdown; charset=utf-8');
    appendVaryAccept(h);
  });
}

async function handle(
  request: Request,
  env: Env,
  url: URL,
  live: boolean,
): Promise<Response> {
  const site = url.pathname.startsWith('/__site/') ? siteOf(request) : null;
  if (site) return proxy(request, site, fetcherFor(site.id, env));
  if (url.pathname.startsWith('/__site/'))
    return new Response('Not found', { status: 404 });

  const redirect = REDIRECTS[url.pathname];
  if (redirect) return Response.redirect(new URL(redirect, url).href, 301);

  const tracked = await analytics(request, url, live);
  if (tracked) return tracked;

  const md = await markdown(request, url, env);
  if (md) return md;

  const response = await env.ASSETS.fetch(request);
  if (response.status === 500 && isPage(request, url))
    return serverError(request, true);
  if (response.status === 404) {
    // a proxied site's root-relative request that the service worker did not catch (first load, or a site it does
    // not list): route it back by Referer, as the preview's proxy does
    const escaped = siteOf(request);
    if (
      escaped?.id === 'ferry' &&
      url.pathname === '/demo/' &&
      request.headers.get('sec-fetch-dest') === 'iframe'
    )
      return Response.redirect(
        new URL(`/__site/ferry${escaped.path}`, url).href,
        307,
      );
    if (escaped) return proxy(request, escaped, fetcherFor(escaped.id, env));
    if (preferredType(request.headers.get('accept')) === 'text/markdown') {
      const body = await (
        await env.ASSETS.fetch(new Request(new URL('/404.md', url)))
      ).text();
      return new Response(body.replaceAll('__PATH__', url.pathname), {
        status: 404,
        headers: {
          'content-type': 'text/markdown; charset=utf-8',
          vary: 'Accept',
          'cache-control': 'no-store',
        },
      });
    }
  }
  return withHeaders(response, (h) => {
    if ((h.get('content-type') ?? '').startsWith('text/html')) {
      appendVaryAccept(h);
      if (isMarkdownRoute(normalizeMarkdownPath(url.pathname))) {
        h.set(
          'link',
          `<${markdownUrl(normalizeMarkdownPath(url.pathname))}>; rel="alternate"; type="text/markdown"`,
        );
      }
    }
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const live = env.STAGE === 'production' && url.origin === SITE_URL;
    let response: Response;
    try {
      response = await handle(request, env, url, live);
    } catch (error) {
      console.error(error);
      response = serverError(request, isPage(request, url));
    }
    return live
      ? response
      : withHeaders(response, (h) => h.set('x-robots-tag', 'noindex'));
  },
};
