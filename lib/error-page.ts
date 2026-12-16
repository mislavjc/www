const style = `
@font-face {
  font-family: "Inter Variable";
  font-weight: 100 900;
  font-display: swap;
  src: url(/fonts/inter-latin-wght-normal.woff2) format("woff2");
}
:root {
  --ui-background: #fff;
  --ui-foreground: #111;
  --ui-muted: #f4f3f0;
  --ui-border: #e4e3df;
  --ui-quiet: #5a5a5a;
  --ui-primary: #002fa7;
  --ui-primary-foreground: #fff;
  --ui-radius: 10px;
  --ui-font-size: 13px;
  --ui-ring: var(--ui-foreground);
  --desk: max(100svh, 31.25vw, 640px);
  --poster: url(/poster/detail-desk-land.webp?archive);
  -webkit-text-size-adjust: 100%;
}
html[data-night] { --poster: url(/poster/detail-desk-land-night.webp?archive) }
* { box-sizing: border-box }
body {
  margin: 0;
  display: grid;
  place-items: center;
  min-height: 100svh;
  padding: max(12px, env(safe-area-inset-top)) 12px calc(31.5svh + 12px);
  color: var(--ui-foreground);
  background: var(--ui-background) var(--poster) center 34.25% / auto var(--desk) no-repeat;
  font: var(--ui-font-size)/1.5 "Inter Variable", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-align: center;
}
main {
  width: min(100%, calc(var(--desk) * .78));
  min-height: calc(var(--desk) * .44);
  display: grid;
  grid-template-rows: auto 1fr;
  background: var(--ui-background);
  border: 7px solid #181512;
  border-radius: calc(var(--ui-radius) + 5px);
  box-shadow: 0 2px 2px #0004, 0 14px 32px -12px #0005;
}
.toolbar {
  position: relative;
  padding: 8px 0;
  background: var(--ui-muted);
  border-radius: 8px 8px 0 0;
  border-bottom: 1px solid var(--ui-border);
  color: var(--ui-quiet);
  font-size: 12px;
}
.toolbar::before {
  content: "";
  position: absolute;
  top: calc(50% - 4px);
  left: 14px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fa635b;
  box-shadow: 14px 0 #f6bd42, 28px 0 #39bd54;
}
.toolbar span {
  display: block;
  width: 52%;
  margin: auto;
  padding: 3px;
  background: var(--ui-background);
  border-radius: 6px;
  box-shadow: 0 0 0 1px var(--ui-border);
}
section { align-self: center; padding: 22px 12px 26px }
svg { display: block; margin: 0 auto 14px; color: var(--ui-primary) }
h1 { margin: 0; font-size: clamp(18px, 2.6svh, 24px); font-weight: 600; letter-spacing: -.035em; line-height: 1.25 }
p { margin: 6px auto 18px; color: var(--ui-quiet); text-wrap: balance }
nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px }
a {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 14px;
  text-decoration: none;
  font-weight: 500;
  color: inherit;
  background: var(--ui-muted);
  border-radius: var(--ui-radius);
  touch-action: manipulation;
}
a:first-child { background: var(--ui-primary); color: var(--ui-primary-foreground) }
a:focus-visible { outline: 2px solid var(--ui-ring); outline-offset: 3px }
@media (hover: hover) and (pointer: fine) {
  a:hover { text-decoration: underline; text-underline-offset: 3px }
}
a:active { opacity: .8 }
@media (pointer: coarse) { a { min-height: 44px } }
@media (max-aspect-ratio: 4/5), (max-width: 540px) and (orientation: portrait) {
  :root { --poster: url(/poster/detail-desk-port.webp?archive) }
  html[data-night] { --poster: url(/poster/detail-desk-port-night.webp?archive) }
  body {
    background-size: 100% max(100svh, 250vw);
    background-position: center 49%;
    align-items: end;
    padding-bottom: min(51svh, calc(100svh - 328px));
  }
  main { width: 96%; min-height: max(19svh, 46vw); border-width: 5px }
  section { padding: 24px 10px }
  a { min-height: 44px; padding: 0 12px }
}
@media (max-height: 510px) and (orientation: landscape) {
  body {
    padding: 12px;
    background-position: center calc(50% + var(--desk) * .1575);
  }
  section { padding: 12px }
  svg { width: 36px; height: auto; margin-bottom: 8px }
  p { margin-bottom: 12px }
}
`;

export function renderErrorPage(status: 404 | 500) {
  const missing = status === 404;
  const title = missing ? 'Page not found' : 'Server error';
  const message = missing
    ? 'There’s nothing at this address.'
    : 'Something went wrong on my end. Try again in a minute.';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${status} — ${title} · Mislav Jovanic</title>
<script src="/theme.js"></script>
<link rel="stylesheet" href="/theme.css">
${missing ? '<link rel="sitemap" type="application/xml" href="/sitemap.xml">\n<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">' : ''}
<style>${style}</style>
</head>
<body>
<main>
  <div class="toolbar" aria-hidden="true"><span>mislavjc.com</span></div>
  <section>
    <svg aria-hidden="true" width="54" height="42" viewBox="0 0 27 21" fill="currentColor" shape-rendering="crispEdges">
      <path d="M1 1h1V0h9v1h1v1h1v1h12v1h1v2H1z"/>
      <path d="M0 7h27v13h-1v1H1v-1H0z"/>
      <path fill="var(--ui-primary-foreground)" d="${missing ? 'M10 10h1V9h5v1h1v3h-1v1h-1v1h-2v-2h1v-1h1v-1h-3v1h-2z' : 'M13 9h2v6h-2z'}M13 16h2v2h-2z"/>
    </svg>
    <h1>${status} — ${title}</h1>
    <p>${message}</p>
    <nav aria-label="Recovery">
      ${missing ? '' : '<a href="">Try again</a>'}
      <a href="/">Back to the room</a>
    </nav>
  </section>
</main>
</body>
</html>`;
}
