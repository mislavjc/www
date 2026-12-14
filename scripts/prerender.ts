import { concerts } from 'lib/data';
import { renderTextPage } from 'lib/html';
import { SAME_AS, siteJsonLd } from 'lib/json-ld';
import { buildLlmsTxt } from 'lib/llms';
import { buildMarkdown, notFoundMarkdown } from 'lib/markdown';
import { DOCS } from 'lib/pages';
import { absoluteUrl, markdownPath, SITE_PAGES, SITE_URL } from 'lib/site';
import { createHash } from 'node:crypto';
// Runs after `vp build` (with bun, for the lib/* path aliases). Turns the one-page room build into a crawlable static
// site for Workers static assets:
//   - one HTML file per room URL (<path>.html, so /about is served without a trailing-slash redirect) (same app shell, its own title, description, canonical and social tags)
//   - the text pages (/notes, /about, /contact, /privacy) and their Markdown siblings, plus llms.txt
//   - sitemap.xml, robots.txt and _headers (cache rules)
import { accessSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { byId } from '../src/content';
import { SITES } from '../src/places';
import { shows, ticketPath } from '../src/tickets/shows';

const DIST = 'dist';
/** Placeholder the Worker swaps for the requested path in 404.md. */
export const NOT_FOUND_PATH = '__PATH__';
const NAME = 'Mislav Jovanic';

const theme = `<script>${readFileSync(join(DIST, 'theme.js'), 'utf8')}</script>
<style>${readFileSync(join(DIST, 'theme.css'), 'utf8')}</style>`;
const footer = `<script>${readFileSync(join(DIST, 'foot.js'), 'utf8')}</script>`;
const write = (path: string, body: string) => {
  const file = join(DIST, path);
  mkdirSync(dirname(file), { recursive: true });
  if (path.endsWith('.html')) {
    const assets =
      '<script src="/theme.js"></script>\n<link rel="stylesheet" href="/theme.css">';
    if (!body.includes(assets)) throw new Error(`Missing theme in ${path}`);
    body = body
      .replace(assets, theme)
      .replace('<script src="/foot.js"></script>', footer);
  }
  writeFileSync(file, body);
};

const esc = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');

// Plausible, proxied same-origin by the Worker (worker/index.ts), as on the previous site. The Worker serves an empty
// script outside production, so previews never count.
export const ANALYTICS = `<script async src="/js/pa.js"></script>
<script>window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init({endpoint:'/api/event'})</script>`;

// Room URLs, matching src/nav.ts (parse/href and its TITLES). Titles follow what the app sets once the camera arrives.
type Room = {
  path: string;
  ticket?: string;
  title: string;
  description: string;
  index: boolean;
};
const model = '/assets/room/room.glb';
const compressed = gzipSync(readFileSync(join(DIST, model)), { level: 9 });
const digest = createHash('sha256')
  .update(compressed)
  .digest('hex')
  .slice(0, 16);
const packedModel = `/_app/room-${digest}.bin`;
writeFileSync(join(DIST, packedModel), compressed);
const shell = readFileSync(join(DIST, 'index.html'), 'utf8')
  .replace(model, packedModel)
  .replace(
    /<link rel="stylesheet" crossorigin href="\/(_app\/[\w.-]+\.css)">/g,
    (_, file: string) =>
      `<style>${readFileSync(join(DIST, file), 'utf8')}</style>`,
  );
const homeDescription =
  /<meta name="description" content="([^"]*)"/.exec(shell)?.[1] ?? '';

const rooms: Room[] = [
  { path: '/', title: NAME, description: homeDescription, index: true },
  ...SITES.map((id) => ({
    path: `/${id}`,
    title: `Projects · ${NAME}`,
    description: `${byId[id].word}: ${byId[id].extract ?? ''}`,
    index: true,
  })),
  {
    path: '/top-artists',
    title: `Top artists · ${NAME}`,
    description: byId.artists.extract ?? '',
    index: true,
  },
  ...Array.from({ length: 8 }, (_, i) => ({
    path: `/top-artists/${i + 1}`,
    title: `Top artists · ${NAME}`,
    description: byId.artists.extract ?? '',
    index: false,
  })),
  {
    path: '/table',
    title: `Table · ${NAME}`,
    description: [
      byId.passport.caption,
      byId.photos.caption,
      byId.tickets.caption,
    ]
      .filter(Boolean)
      .join(' · '),
    index: true,
  },
  ...shows.flatMap((show, i) => {
    const ticket = ticketPath(show);
    accessSync(join(DIST, `assets/cards${ticket}.jpg`));
    const paths = [ticket, `/shows/${i + 1}`];
    if (!i) paths.push('/shows');
    return paths.map((path) => ({
      path,
      ticket,
      title: `${show.artist} · ${NAME}`,
      description: `${show.artist} · ${show.location} · ${show.date}`,
      index: path === ticket,
    }));
  }),
  {
    path: '/passport',
    title: `Passport · ${NAME}`,
    description: byId.passport.extract ?? '',
    index: true,
  },
  {
    path: '/photographs',
    title: `Photographs · ${NAME}`,
    description: byId.photos.meta ?? '',
    index: true,
  },
  ...Array.from({ length: 12 }, (_, i) => ({
    path: `/photographs/${i + 1}`,
    title: `Photographs · ${NAME}`,
    description: byId.photos.meta ?? '',
    index: false,
  })),
];

const jsonLd = `<script type="application/ld+json">${JSON.stringify(siteJsonLd).replaceAll('<', '\\u003c')}</script>`;

const roomHtml = (room: Room) => {
  const url =
    room.path === '/' ? `${SITE_URL}/` : absoluteUrl(room.ticket ?? room.path);
  const set = (html: string, pattern: RegExp, value: string) => {
    if (!pattern.test(html))
      throw new Error(`prerender: shell is missing ${pattern}`);
    return html.replace(pattern, (_, lead: string) => `${lead}${esc(value)}"`);
  };
  let html = shell.replace(
    /<title>[^<]*<\/title>/,
    `<title>${esc(room.title)}</title>`,
  );
  if (SITES.some((site) => room.path === `/${site}`))
    html = html.replaceAll(
      'as="fetch" crossorigin fetchpriority="low"',
      'as="fetch" crossorigin fetchpriority="low" media="(min-width: 760px) and (min-height: 541px)"',
    );
  html = set(
    html,
    /(<meta name="description" content=")[^"]*"/,
    room.description,
  );
  html = set(html, /(<link rel="canonical" href=")[^"]*"/, url);
  html = set(html, /(<meta property="og:url" content=")[^"]*"/, url);
  if (room.ticket) {
    const image = absoluteUrl(`/assets/cards${room.ticket}.jpg`);
    const alt = `Ticket stub: ${room.description}`;
    html = set(html, /(<meta property="og:image" content=")[^"]*"/, image);
    html = set(html, /(<meta name="twitter:image" content=")[^"]*"/, image);
    html = set(html, /(<meta property="og:image:alt" content=")[^"]*"/, alt);
    html = set(html, /(<meta name="twitter:image:alt" content=")[^"]*"/, alt);
  }
  html = set(html, /(<meta property="og:title" content=")[^"]*"/, room.title);
  html = set(
    html,
    /(<meta property="og:description" content=")[^"]*"/,
    room.description,
  );
  html = set(html, /(<meta name="twitter:title" content=")[^"]*"/, room.title);
  html = set(
    html,
    /(<meta name="twitter:description" content=")[^"]*"/,
    room.description,
  );
  const head = [
    '<link rel="icon" href="/favicon.ico" sizes="32x32" />',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
    '<link rel="manifest" href="/site.webmanifest" />',
    room.path === '/'
      ? `<link rel="alternate" type="text/markdown" href="${SITE_URL}/index.md" />`
      : '',
    room.index ? '' : '<meta name="robots" content="noindex, follow" />',
    room.path === '/' ? jsonLd : '',
    ...(room.path === '/'
      ? SAME_AS.map((profile) => `<link rel="me" href="${profile}" />`)
      : []),
    ANALYTICS,
  ].filter(Boolean);
  return html.replace('</head>', `${head.join('\n')}\n</head>`);
};

for (const room of rooms) {
  write(
    room.path === '/' ? 'index.html' : `${room.path.slice(1)}.html`,
    roomHtml(room),
  );
}

// Text pages: the content the previous site carried, kept reachable until it finds its place in the room.
const textPages = [
  {
    path: '/notes',
    title: 'Notes',
    description: `Music, photography, code and travel: the long version, with all ${concerts.length} shows.`,
  },
  ...DOCS.map((doc) => ({
    path: doc.path,
    title: doc.shortTitle,
    description: doc.summary,
  })),
];
for (const page of textPages) {
  const markdown = buildMarkdown(page.path);
  if (!markdown) throw new Error(`prerender: no Markdown for ${page.path}`);
  write(
    `${page.path.slice(1)}.html`,
    renderTextPage({ ...page, markdown, head: ANALYTICS }),
  );
}
for (const page of SITE_PAGES)
  write(markdownPath(page.path), buildMarkdown(page.path) ?? '');
write('llms.txt', buildLlmsTxt());

// The 404s: the Worker fills in the path of the Markdown one; the HTML one (WWW-39's page) gets the same recovery links.
write('404.md', notFoundMarkdown(NOT_FOUND_PATH));
const notFound = readFileSync(join(DIST, '404.html'), 'utf8');
write('500.html', readFileSync(join(DIST, '500.html'), 'utf8'));
write(
  '404.html',
  notFound.replace(
    '</head>',
    '<link rel="sitemap" type="application/xml" href="/sitemap.xml" />\n<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt" />\n</head>',
  ),
);

const today = new Date().toISOString().slice(0, 10);
const indexed = [
  ...rooms.filter((room) => room.index).map((room) => room.path),
  ...textPages.map((page) => page.path),
];
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexed.map((path) => `  <url><loc>${absoluteUrl(path)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`,
);
write(
  'robots.txt',
  `User-agent: *
Allow: /
Disallow: /__site/

Sitemap: ${SITE_URL}/sitemap.xml
`,
);

const STATIC_DIRS = [
  'assets',
  'fonts',
  'foot',
  'globe',
  'objects',
  'passport',
  'passport3d',
  'photo',
  'poster',
  'records',
  'sites',
  'sounds',
  'binder3d',
  'thumbs',
];
write(
  '_headers',
  `https://:version.:subdomain.workers.dev/*
  X-Robots-Tag: noindex

/_app/*
  Cache-Control: public, max-age=31536000, immutable

${STATIC_DIRS.map((dir) => `/${dir}/*\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800`).join('\n\n')}

/og-image.jpg
  Cache-Control: public, max-age=86400

/__site-sw.js
  Cache-Control: no-cache
  Service-Worker-Allowed: /
`,
);

console.log(
  `prerender: ${rooms.length} room URLs, ${textPages.length} text pages, ${indexed.length} in the sitemap`,
);
