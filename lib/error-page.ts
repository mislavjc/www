const folder = `<svg class="pixel" viewBox="0 0 44 38" aria-hidden="true">
  <path fill="#101b34" opacity=".14" d="M4 35h36v2H4z"/>
  <path fill="#163959" d="M3 7h2V5h12v2h2v2h21v2h2v22h-2v2H4v-2H2V7z"/>
  <path fill="#348cc5" d="M4 8h2V7h10v2h2v2h22v15H4z"/>
  <path fill="#89dfff" d="M4 8h2V7h10v1H6v1H4zM18 11h22v1H18z"/>
  <path fill="#204365" d="M10 3h2V1h16v2h2v2h2v2h2v2h2v13H10z"/>
  <path fill="#fbfaf1" d="M12 3h15v7h7v9H12z"/>
  <path fill="#b6cce1" d="M28 4h1v2h2v2h2v1h-5zM14 6h9v1h-9zM14 9h11v1H14z"/>
  <path fill="#163959" d="M1 13h41v2h2v10h-1v7h-2v2H3v-2H2v-7H1v-8H0v-2h1z"/>
  <path fill="#459ed8" d="M2 15h40v9h-1v8h-2v1H5v-1H4v-8H3v-7H2z"/>
  <path fill="#8bd9fa" d="M2 15h40v3h-1v6h-1v6H5v-7H4v-6H2z"/>
  <path fill="#66c0ef" d="M4 21h37v3h-1v6h-1v2H6v-2H5v-6H4z"/>
  <path fill="#ddfaff" d="M2 15h40v1H2zM4 17h1v5H4zM5 23h1v6H5z"/>
  <path fill="#123e69" d="M17 19h2v-1h6v1h2v5h-2v1h-2v2h-3v-3h2v-1h2v-3h-4v2h-3zM20 28h3v3h-3z"/>
</svg>`;

const mac = `<svg class="pixel" viewBox="0 0 44 38" aria-hidden="true">
  <path fill="#101b34" opacity=".14" d="M5 35h34v2H5z"/>
  <path fill="#292935" stroke="#cbc9bf" stroke-width=".5" d="M8 2h2V0h24v2h2v29h-2v5H10v-5H8z"/>
  <path fill="#aaa99f" d="M10 2h24v28H10zM12 31h20v3H12z"/>
  <path fill="#e5dfc9" d="M10 2h22v26H10z"/>
  <path fill="#fffbeb" d="M10 2h22v1H11v24h-1z"/>
  <path fill="#817f78" d="M12 5h20v15H12zM12 31h20v1H12z"/>
  <path fill="#222638" d="M13 6h18v13H13zM22 23h9v2h-9zM29 26h2v1h-2z"/>
  <path fill="#344459" d="M14 7h9v2h-3v2h-3v2h-3z"/>
  <path fill="#b1efff" d="M17 9h2v3h-2zM25 9h2v3h-2zM19 14h6v1h2v2h-2v-1h-6v1h-2v-2h2z"/>
  <path fill="#fa6c55" d="M13 23h4v3h-4z"/>
  <path fill="#ffc741" d="M13 24h4v1h-4z"/>
  <path fill="#6bb277" d="M13 25h4v1h-4z"/>
</svg>`;

const style = `
@font-face {
  font-family: Inter;
  font-weight: 100 900;
  font-display: swap;
  src: url(/fonts/inter-latin-wght-normal.woff2) format("woff2");
}
:root {
  --ui-background: #fff;
  --ui-foreground: #1d1d1f;
  --ui-muted: #f2f2f4;
  --ui-quiet: #626267;
  --ui-border: #0002;
  --ui-ring: var(--ui-foreground);
  --ui-font-sans: Inter, -apple-system, system-ui, sans-serif;
  --desk: url(/poster/mac-wide-day.webp);
  --screen: #fffefa;
  --room: #b3a899;
  --button: linear-gradient(#fff, #f6f6f5);
  --shadow: 0 1px 2px #0002, 0 0 0 1px #0002;
  -webkit-text-size-adjust: 100%;
}
html[data-night] {
  --desk: url(/poster/mac-wide-night.webp);
  --screen: #232324;
  --room: #392820;
  --button: linear-gradient(#535354, #474749);
  --shadow: 0 1px 3px #0005, inset 0 1px #fff2, 0 0 0 1px #1117;
}
* { box-sizing: border-box }
body {
  margin: 0;
  background: var(--ui-background);
  color: var(--ui-foreground);
  font-family: var(--ui-font-sans);
  -webkit-font-smoothing: antialiased;
}
.scene {
  position: relative;
  height: 100svh;
  min-height: 350px;
  overflow: hidden;
  background: var(--room);
}
.desk {
  position: absolute;
  left: 50%;
  top: 34.3%;
  transform: translate(-50%, -34.3%);
  width: max(100vw, 240svh, 1632px);
  aspect-ratio: 12 / 5;
  background: var(--desk) center / 100% 100% no-repeat,
    linear-gradient(#a1978b, #ddd5cc 72%, #958b80) 50% 64% / 7% 16% no-repeat;
}
.desk::before {
  content: "";
  position: absolute;
  inset: 13.6% 34.25% 45%;
  background: #171312;
  clip-path: polygon(0 0, 100% 0, 96.2% 100%, 3.8% 100%);
}
main {
  position: absolute;
  left: 34.5%;
  top: 14.26%;
  width: 31%;
  height: 40.12%;
  container-type: size;
  background: var(--screen);
  clip-path: polygon(0 0, 100% 0, 96.2% 100%, 3.8% 100%);
}
.toolbar {
  display: grid;
  grid-template-columns: 1fr 46% 1fr;
  align-items: center;
  height: 11%;
  padding: 0 3%;
  border-bottom: 1px solid var(--ui-border);
  background: var(--ui-muted);
  color: var(--ui-quiet);
  font-size: clamp(10px, 1.65cqw, 14px);
}
.toolbar div { display: flex; align-items: center; gap: 1em }
.toolbar svg { width: 1.25em; height: 1.25em; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; fill: none }
.toolbar div:last-child { justify-content: end }
.lights {
  display: block;
  width: .84em;
  height: .84em;
  margin-right: 2.5em;
  background: #ff5f57;
  box-shadow: 1.25em 0 #febc2e, 2.5em 0 #28c840;
  border-radius: 50%;
}
.toolbar span {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: .5em;
  height: 64%;
  border-radius: .52em;
  background: var(--screen);
  box-shadow: 0 0 0 1px var(--ui-border);
}
.toolbar span svg { width: .9em }
.message {
  height: 89%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-bottom: 2cqh;
  text-align: center;
}
.pixel { display: block; height: clamp(44px, 22cqh, 112px); flex: none; shape-rendering: crispEdges }
h1 {
  font-size: clamp(18px, 6.8cqh, 32px);
  line-height: 1.16;
  font-weight: 640;
  letter-spacing: -.04em;
  margin: 3.4cqh 0 0;
}
p { margin: 1.7cqh 0 0; color: var(--ui-quiet); font-size: clamp(13px, 4cqh, 17px); line-height: 1.4; letter-spacing: -.015em }
nav { display: flex; align-items: center; gap: 10px; margin-top: 5.5cqh }
a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .5em;
  padding: .55em 1.05em;
  border-radius: .55em;
  font-size: clamp(13px, 3.7cqh, 16px);
  line-height: 1.3;
  font-weight: 520;
  letter-spacing: -.015em;
  color: inherit;
  background: var(--button);
  box-shadow: var(--shadow);
  text-decoration: none;
  touch-action: manipulation;
}
a svg { order: -1; width: 1.1em; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round }
a:focus-visible { outline: 2px solid var(--ui-ring); outline-offset: 3px }
@media (hover: hover) and (pointer: fine) { a:hover { background: var(--ui-muted) } }
a:active { box-shadow: inset 0 1px 4px #0003, 0 0 0 1px var(--ui-border) }
@media (pointer: coarse) { a { min-height: 44px } }
@media (min-aspect-ratio: 3/1), (max-height: 470px) {
  .desk { top: 42% }
}
@media (max-aspect-ratio: 9/10), (max-width: 560px) {
  :root { --desk: url(/poster/mac-phone-day.webp) }
  html[data-night] { --desk: url(/poster/mac-phone-night.webp) }
  .desk {
    width: max(118vw, 46svh, 376px);
    aspect-ratio: 9 / 20;
    top: 38.67%;
    background-size: 100% 100%, 15% 7%;
    background-position: center, 50% 51%;
    transform: translate(-50%, -38.67%);
  }
  .desk::before { inset: 29% 10.85% 51.6%; clip-path: polygon(0 0, 100% 0, 94.4% 100%, 5.6% 100%) }
  main {
    left: 11.32%;
    top: 29.28%;
    width: 77.36%;
    height: 18.77%;
    clip-path: polygon(0 0, 100% 0, 94.4% 100%, 5.6% 100%);
  }
}
@container (height < 260px) {
  .toolbar { height: 14%; font-size: 10px }
  .toolbar div { gap: .75em }
  .toolbar .extra { display: none }
  .message { height: 86%; padding-bottom: 0 }
  .pixel { height: 23cqh }
  h1 { margin: 2cqh 0 0 }
  p { margin: 1.5cqh 0 0; font-size: 13px }
  nav { margin-top: 3.5cqh }
  a { position: relative; min-height: 36px; padding-inline: .85em }
  a::after { content: ""; position: absolute; inset: -4px 0 }
}
@container (height < 180px) {
  .toolbar { font-size: 9px }
  .pixel { height: 20cqh }
  h1 { font-size: 17px }
  nav { gap: 7px }
  a { padding-inline: .6em }
}
`;

const toolbar = `
<div class="toolbar" aria-hidden="true">
  <div>
    <i class="lights"></i>
    <svg class="extra" viewBox="0 0 18 16"><path d="M2 2.5h14v11H2zM7 2.5v11"/></svg>
    <svg viewBox="0 0 16 16"><path d="M11 2 5 8l6 6"/></svg>
    <svg viewBox="0 0 16 16" opacity=".4"><path d="M5 2l6 6-6 6"/></svg>
  </div>
  <span><svg viewBox="0 0 14 16"><rect x="2" y="7" width="10" height="8" rx="2"/><path d="M4 7V4a3 3 0 0 1 6 0v3"/></svg>mislavjc.com</span>
  <div>
    <svg viewBox="0 0 18 17"><path d="M9 10V2M5.5 5 9 1.5 12.5 5M4 7.5H3v8h12v-8h-1"/></svg>
    <svg class="extra" viewBox="0 0 18 18"><path d="M9 3v12M3 9h12"/></svg>
    <svg viewBox="0 0 18 18"><path d="M2 2h6v6H2zM10 2h6v6h-6zM2 10h6v6H2zM10 10h6v6h-6z"/></svg>
  </div>
</div>`;

export function renderErrorPage(status: 404 | 500) {
  const missing = status === 404;
  const title = missing ? 'Page not found' : 'Server error';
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
<div class="scene">
  <div class="desk">
    <main>
      ${toolbar}
      <div class="message">
        ${missing ? folder : mac}
        <h1>${status} — ${title}</h1>
        <p>${missing ? 'This one’s missing from my files.' : 'Something went wrong on my end.'}</p>
        <nav aria-label="Recovery">
          ${missing ? '' : '<a href="">Try again<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M17 9a7 7 0 1 0-1 5M12 8h5V3"/></svg></a>'}
          <a href="/">Back to the room<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M8 4 2 10l6 6M2 10h16"/></svg></a>
        </nav>
      </div>
    </main>
  </div>
</div>
</body>
</html>`;
}
