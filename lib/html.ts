// HTML for the text pages (/notes, /about, /contact, /privacy), rendered from
// the same Markdown agents get, so the two representations cannot drift. The
// Markdown builders only emit headings, a blockquote, paragraphs, lists, links
// and bold labels, so this handles exactly that subset.

import { markdownUrl, SITE_URL } from 'lib/site';

const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const inline = (text: string) =>
  escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
      const external = /^https?:/.test(url) && !url.startsWith(SITE_URL);
      return `<a href="${url}"${external ? ' rel="noreferrer"' : ''}>${label}</a>`;
    })
    .replace(
      /(^|[\s(])(https?:\/\/[^\s)<]+)/g,
      (_, lead: string, url: string) => `${lead}<a href="${url}">${url}</a>`,
    );

export const markdownToHtml = (markdown: string): string =>
  markdown
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const heading = /^(#{1,3}) (.*)$/.exec(block);
      if (heading) {
        const level = heading[1].length;
        return `<h${level}>${inline(heading[2])}</h${level}>`;
      }
      if (block.startsWith('> ')) {
        return `<p class="lede">${inline(block.slice(2))}</p>`;
      }
      if (block.startsWith('- ')) {
        const items = block
          .split('\n')
          .map((line) => `<li>${inline(line.replace(/^- /, ''))}</li>`);
        return `<ul>${items.join('')}</ul>`;
      }
      return `<p>${inline(block)}</p>`;
    })
    .join('\n');

export type TextPage = {
  path: string;
  title: string;
  description: string;
  markdown: string;
  /** Snippets for the end of <head>: analytics, JSON-LD. */
  head?: string;
};

const STYLE = `@font-face{font-family:"Inter Variable";font-style:normal;font-display:swap;font-weight:100 900;src:url(/fonts/inter-latin-wght-normal.woff2) format("woff2-variations")}
:root{--ink:var(--ui-foreground,#111);--mute:var(--ui-muted-foreground,#737373);--ikb:var(--ui-primary,#002FA7)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
html,body{margin:0;background:var(--ui-background,#fff);color:var(--ink);font-family:"Inter Variable",Inter,-apple-system,system-ui,sans-serif;font-size:14px;line-height:24px;-webkit-font-smoothing:antialiased}
a{color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
@media (hover:hover) and (pointer:fine){a:hover{color:var(--ikb)}}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px;border-radius:2px}
header{display:flex;justify-content:space-between;gap:32px;padding:28px 32px}
main{max-width:640px;padding:0 32px 96px}
h1{font-size:20px;line-height:28px;font-weight:600;margin:24px 0 8px;text-wrap:balance}
h2{font-size:14px;font-weight:600;margin:40px 0 8px}
h3{font-size:14px;font-weight:600;margin:24px 0 8px;color:var(--mute)}
p{margin:0 0 12px;text-wrap:pretty}
.lede{color:var(--mute)}
ul{margin:0 0 12px;padding-left:18px}
li{margin:0 0 4px}
code{font:inherit}
@media (max-width:600px){header,main{padding-left:20px;padding-right:20px}}`;

export const renderTextPage = (page: TextPage): string => {
  const url = page.path === '/' ? SITE_URL : `${SITE_URL}${page.path}`;
  const title = `${page.title} · Mislav Jovanic`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<script src="/theme.js"></script>
<link rel="stylesheet" href="/theme.css">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(page.description)}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" type="text/markdown" href="${markdownUrl(page.path)}" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Mislav Jovanic" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(page.description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${SITE_URL}/og-image.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:site" content="@mislavjc" />
<meta name="twitter:image" content="${SITE_URL}/og-image.jpg" />
<style>${STYLE}</style>
${page.head ?? ''}
</head>
<body>
<header><a href="/">← mislavjc.com</a></header>
<main>
${markdownToHtml(page.markdown)}
</main>
</body>
</html>
`;
};
