// Same-origin reverse proxy for Mislav's own sites: /__site/<id>/* → the site, so the monitor in the room can paint
// them (cross-origin frames are never painted into the canvas) and the page can reach into them. Port of the preview's
// Node proxy (the crew's realtime-room-app/tools/proxy.mjs, WWW-44):
//   - frame and CSP headers are dropped, Location is rewritten, requests and responses carry no cookies
//   - links to the site's own origin in its HTML stay on the proxy
//   - one pre-boot script moves the URL off the prefix, so each site's router sees its real paths
//   - requests that escape the prefix (root-relative assets, client-side routing) come back by Referer here and by the
//     service worker (public/__site-sw.js) in the browser
//   - the site's own subdomains go through /__site/<id>/__host/<host>/*
//   - Stoop is read-only here: anyone can deploy to it without an account, so writes are refused, its actions open
//     stoop.run in a new tab, and its subdomains (other people's uploads) are never served from this origin
// The ids are the app's (src/screen/live.ts).

export const SITES = {
  stoop: 'https://stoop.run',
  ferry: 'https://ferry.mislavjc.com',
  rack: 'https://rack.mislavjc.com',
  stamped: 'https://stamped.today',
  doseg: 'https://doseg.hr',
  photography: 'https://photos.mislavjc.com',
  acj: 'https://www.acj-aims.hr',
  logokod:
    'https://logokod-web-website-production-xrgbc7v6snblwf52.mislavjc.workers.dev',
} as const satisfies Record<string, string>;

export type SiteId = keyof typeof SITES;

const isSite = (id: string): id is SiteId => Object.hasOwn(SITES, id);

const DROP_RESPONSE = new Set([
  'content-security-policy',
  'content-security-policy-report-only',
  'x-frame-options',
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'strict-transport-security',
  'cross-origin-opener-policy',
  'cross-origin-embedder-policy',
  'cross-origin-resource-policy',
  'alt-svc',
  'report-to',
  'nel',
  'connection',
  'keep-alive',
  'set-cookie',
  'set-cookie2',
  'www-authenticate',
  'proxy-authenticate',
  'clear-site-data',
]);

const DROP_REQUEST =
  /^(host|connection|origin|referer|cookie2?|authorization|proxy-authorization|accept-encoding|content-length|transfer-encoding|upgrade|sec-fetch-.*|x-forwarded-.*|forwarded|cf-.*|x-real-ip|cdn-loop)$/i;

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const bareHost = (origin: string) => new URL(origin).host.replace(/^www\./, '');

/** Which proxied site a request belongs to: by its path, or by the Referer of a request that escaped the prefix. */
export function siteOf(request: Request): { id: SiteId; path: string } | null {
  const url = new URL(request.url);
  const direct = /^\/__site\/([a-z]+)(\/.*)?$/.exec(url.pathname);
  if (direct)
    return isSite(direct[1])
      ? { id: direct[1], path: (direct[2] ?? '/') + url.search }
      : null;
  const referer = request.headers.get('referer');
  if (!referer) return null;
  let from: URL;
  try {
    from = new URL(referer);
  } catch {
    return null;
  }
  if (from.host !== url.host) return null;
  const ref = /^\/__site\/([a-z]+)\//.exec(from.pathname);
  return ref && isSite(ref[1])
    ? { id: ref[1], path: url.pathname + url.search }
    : null;
}

// Stoop's buttons, forms and drops start real deployments and sign-ins, which belong on stoop.run itself. Runs before
// its own listeners; /about, its copy button and links between pages stay in the frame.
const STOOP_ACTIONS = `<script>(()=>{
const stop=(e)=>{e.preventDefault();e.stopImmediatePropagation()};
const leave=(e,path)=>{stop(e);open('https://stoop.run'+path,'_blank','noopener')};
addEventListener('click',(e)=>{
const el=e.target.closest&&e.target.closest('button,input,a[href^="/login"]');
if(!el)return;
const label=(el.getAttribute('aria-label')||el.textContent).trim();
if(/^(about$|copy|copied)/i.test(label))return;
leave(e,/^sign up/i.test(label)?'/login?mode=sign-up':/^sign in/i.test(label)?'/login':'/');
},true);
addEventListener('submit',(e)=>leave(e,'/login'),true);
for(const type of ['dragenter','dragover','drop'])addEventListener(type,(e)=>{stop(e);if(e.dataTransfer)e.dataTransfer.dropEffect='none'},true);
})()</script>`;

/** The site's HTML, kept on the proxy: its own absolute links become relative, and the prefix drops before boot. */
export function rewriteHtml(html: string, id: SiteId): string {
  const host = bareHost(SITES[id]);
  if (id === 'ferry')
    return html.replace(
      /(\s(?:src|href|srcset)=["'])(?:https:\/\/ferry\.mislavjc\.com)?\/(?!\/)/gi,
      '$1/__site/ferry/',
    );
  if (id === 'photography')
    html = html
      .replace(
        /(\s(?:src|href)=["'])\/gallery\/([\w.-]+\.js)(?=["'?])/g,
        '$1/__site/photography/__gallery/$2',
      )
      .replace(
        /<head[^>]*>/i,
        (head) =>
          head +
          '<style>#title{mix-blend-mode:normal!important;color:CanvasText!important;text-shadow:0 0 3px Canvas}</style>',
      );
  const boot =
    "<script>history.replaceState(history.state,'',(location.pathname.replace(/^\\/__site\\/[a-z]+/,'')||'/')+location.search+location.hash)</script>";
  return html
    .replace(
      /<head[^>]*>/i,
      (head) => head + boot + (id === 'stoop' ? STOOP_ACTIONS : ''),
    )
    .replace(
      new RegExp(
        `(\\shref=["'])https?://(www\\.)?${escapeRegExp(host)}(?=[/"'])`,
        'g',
      ),
      '$1',
    );
}

export function rewriteLocation(
  location: string,
  upstream: string,
  id: SiteId,
  origin: string,
): string {
  const target = new URL(location, upstream);
  return bareHost(origin) === target.host.replace(/^www\./, '')
    ? `/__site/${id}${target.pathname}${target.search}`
    : target.href;
}

/** The upstream URL for a proxied path, following /__host/<sub.domain>/ for the site's own subdomains. */
export function upstreamUrl(
  id: SiteId,
  path: string,
): { origin: string; url: string } {
  let origin: string = SITES[id];
  if (id === 'photography' && path.startsWith('/__gallery/'))
    path = path.replace('/__gallery/', '/gallery/');
  let rest = path;
  const sub = /^\/__host\/([a-z0-9.-]+)(\/.*)$/.exec(path);
  const domain = bareHost(origin);
  if (
    sub &&
    id !== 'stoop' &&
    (sub[1] === domain || sub[1].endsWith(`.${domain}`))
  ) {
    origin = `https://${sub[1]}`;
    rest = sub[2];
  }
  return { origin, url: origin + rest };
}

export async function proxy(
  request: Request,
  { id, path }: { id: SiteId; path: string },
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (id === 'stoop' && !['GET', 'HEAD'].includes(request.method))
    return new Response('Open https://stoop.run to do this.', {
      status: 405,
      headers: {
        allow: 'GET, HEAD',
        'content-type': 'text/plain',
        'cache-control': 'no-store',
      },
    });
  const { origin, url } = upstreamUrl(id, path);
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!DROP_REQUEST.test(key)) headers.set(key, value);
  });
  headers.set('referer', `${SITES[id]}/`);
  if (request.headers.has('origin')) headers.set('origin', SITES[id]);

  let upstream: Response;
  try {
    upstream = await fetcher(url, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method)
        ? undefined
        : await request.arrayBuffer(),
      redirect: 'manual',
    });
  } catch (error) {
    return new Response(
      `proxy: ${error instanceof Error ? error.message : String(error)}`,
      {
        status: 502,
        headers: { 'content-type': 'text/plain' },
      },
    );
  }

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!DROP_RESPONSE.has(key.toLowerCase())) out.set(key, value);
  });
  const location = upstream.headers.get('location');
  if (location) out.set('location', rewriteLocation(location, url, id, origin));
  out.set('cache-control', upstream.headers.get('cache-control') ?? 'no-store');
  if (id === 'photography' && path.startsWith('/__gallery/'))
    out.set('cache-control', 'no-store');
  out.set('x-robots-tag', 'noindex');

  const type = upstream.headers.get('content-type') ?? '';
  const body =
    upstream.ok && type.startsWith('text/html') && request.method !== 'HEAD'
      ? rewriteHtml(await upstream.text(), id)
      : upstream.body;
  const empty =
    request.method === 'HEAD' || [101, 204, 205, 304].includes(upstream.status);
  return new Response(empty ? null : body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}
