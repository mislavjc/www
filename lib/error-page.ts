const paper = `
@font-face {
  font-family: Inter;
  font-weight: 100 900;
  font-display: swap;
  src: url(/fonts/inter-latin-wght-normal.woff2) format("woff2");
}
:root {
  --ui-background: #fff;
  --ui-ring: currentColor;
  --ui-font-sans: Inter, Arial, sans-serif;
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='170' height='170'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Cpath fill='white' filter='url(%23n)' d='M0 0h170v170H0z'/%3E%3C/svg%3E");
  --table: #c6b9a4;
  --light: linear-gradient(125deg, #fff9df88 4%, transparent 29%, #fff8df55 30%, #fff8df55 51%, transparent 52%, #4a302115 80%);
  -webkit-text-size-adjust: 100%;
}
html[data-night] {
  --table: #241b19;
  --light: radial-gradient(ellipse at 83% 8%, #ff9b484d, transparent 60%);
}
* { box-sizing: border-box }
body {
  margin: 0;
  background: var(--ui-background);
  font: 500 16px/1.25 var(--ui-font-sans);
  -webkit-font-smoothing: antialiased;
}
.desk {
  display: grid;
  place-items: center;
  min-height: 100svh;
  padding: max(36px, env(safe-area-inset-top)) 0 max(36px, env(safe-area-inset-bottom));
  overflow: clip;
  background: var(--light), var(--grain), var(--table);
  background-blend-mode: normal, soft-light, normal;
}
main { position: relative; container-type: inline-size; isolation: isolate }
main::after, .stock::after {
  content: "";
  position: absolute;
  inset: 0;
  background: var(--grain);
  mix-blend-mode: hard-light;
  opacity: .5;
  border-radius: inherit;
  pointer-events: none;
}
[data-night] main { filter: sepia(.25) brightness(.88) }
h1 { margin: 0 }
svg { display: block; width: 100% }
a {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .55em;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
  touch-action: manipulation;
}
a svg { width: 1.35em }
a[href="/"] svg { order: -1 }
a:focus-visible { outline: 3px solid var(--ui-ring); outline-offset: 5px }
@media (hover: hover) and (pointer: fine) {
  a:hover { text-decoration: underline; text-underline-offset: .16em }
}
a:active { opacity: .75 }
`;

const back = `<a href="/">Back to the room<svg aria-hidden="true" viewBox="0 0 28 20" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M11 1 2 10l9 9M2 10h25"/></svg></a>`;

const passport = `
main {
  width: clamp(524px, min(86vw, 104svh), 990px);
  aspect-ratio: 24 / 17;
  transform: rotate(-3deg);
  color: #203b66;
  background: #faf6e8;
  border-radius: 2.3% / 3%;
  box-shadow: 0 1px 2px #473526, 0 4px #ded5c0, 0 5px #a89a83, 0 8px #ede4ce,
    0 9px #857b67, 0 11px #d4c9af, 0 8px 0 7px #222d46, 0 11px 0 7px #141728,
    0 19px 15px #301d1477, 0 36px 54px -9px #301d1466;
}
.leaf {
  position: absolute;
  inset: 0 50% 0 0;
  border-radius: 4.6% 0 0 4.6% / 3%;
  background: #faf6e8 url(/objects/visas.webp) center / cover;
  background-blend-mode: multiply;
}
.seam {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(90deg, #ab90731f, transparent 10%, transparent 36%, #fff5 42%, #66401921 48%, #63442357 49.8%, #41220877 50%, #75472533 50.3%, #7547250a 56%, #fff5 61%, transparent 78%, #b5936c19);
  box-shadow: inset 0 1px 3px #55381538;
}
.seam::after {
  content: "";
  position: absolute;
  inset: 0 auto 0 50%;
  border-left: 2px dashed #fff6da99;
}
.page {
  position: absolute;
  inset: 0 0 0 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.waves { position: absolute; inset: 10% 0 auto; height: 78%; opacity: .15 }
.visas { margin-top: 5%; font: 600 1.35cqw monospace; letter-spacing: .2em }
.folio { position: absolute; inset: auto 5% 2% 25%; border-bottom: 1px solid #36558260; padding-bottom: 3%; text-align: right; font: 1.3cqw monospace }
h1 {
  position: relative;
  margin-top: 14%;
  width: 80%;
  padding: 3% 3.5% 4%;
  border: .36cqw solid;
  border-radius: 2cqw;
  color: #b22f26;
  transform: rotate(8deg);
  text-align: center;
  text-transform: uppercase;
  font-size: 3.42cqw;
  letter-spacing: -.045em;
  line-height: 1;
  mix-blend-mode: multiply;
}
h1 small {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: .2cqw solid;
  padding-bottom: 3%;
  font: bold 1.6cqw monospace;
  letter-spacing: .14em;
}
small svg { width: 3.4cqw }
.dots { margin: 5% auto }
.return { transform: rotate(-5deg); margin-top: 12%; font-size: max(16px, 2.2cqw); font-weight: 750; letter-spacing: -.035em }
a { padding: .56em .9em; border: .16em solid; border-radius: .26em; background: #203b6609 }
@media (max-width: 610px) {
  main { width: min(164vw, max(525px, 121svh)); transform: translateX(-24%) rotate(-3deg) }
  .desk { grid-template-columns: 100%; min-height: 100svh }
  .return { font-size: max(16px, 2.65cqw) }
}
@media (max-height: 510px) and (min-width: 611px) {
  .desk { padding: 9px 0 }
  main { transform: rotate(-1.5deg) }
}
`;

const missingPage = `
<div class="leaf" aria-hidden="true"></div>
<div class="seam" aria-hidden="true"></div>
<div class="page">
  <svg class="waves" aria-hidden="true" viewBox="0 0 400 480" preserveAspectRatio="none">
    <defs><pattern id="lines" patternUnits="userSpaceOnUse" width="400" height="6" overflow="visible">
      <path d="M0 3Q50 -3 100 3T200 3T300 3T400 3" fill="none" stroke="currentColor" stroke-width=".6"/>
    </pattern></defs>
    <path fill="url(#lines)" d="M0 0H400V480H0Z"/>
  </svg>
  <div class="visas" aria-hidden="true">VIZE · VISAS</div>
  <h1 aria-label="404 — Page not found">
    <small aria-hidden="true">
      <svg viewBox="0 0 32 24" fill="currentColor"><path d="M0 9h3l4 2h6L7 0h4l10 11h7q4 0 4 2t-4 2h-7l-10 9H7l6-9H6l-4 2H0l2-4z"/></svg>
      mislavjc.com
    </small>
    <svg class="dots" viewBox="0 0 330 150" aria-hidden="true">
      <defs>
        <pattern id="ink" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2.45" fill="currentColor"/></pattern>
        <path id="four" fill-rule="evenodd" d="M54 0H90V90H102V120H90V150H54V120H0V90ZM54 48 30 90H54Z"/>
      </defs>
      <g fill="url(#ink)">
        <use href="#four"/>
        <path fill-rule="evenodd" d="M114 51Q114 0 165 0T216 51V99Q216 150 165 150T114 99ZM150 48V102Q150 120 165 120T180 102V48Q180 30 165 30T150 48Z"/>
        <use href="#four" x="228"/>
      </g>
    </svg>
    Page not found
  </h1>
  <div class="return">${back}</div>
  <div class="folio" aria-hidden="true">5</div>
</div>`;

const ticket = `
main {
  width: clamp(580px, min(78vw, 145svh), 1020px);
  transform: rotate(-5deg);
  color: #25152e;
  filter: drop-shadow(1px 3px 1px #25161066) drop-shadow(1px 16px 14px #25161055);
}
[data-night] main { filter: drop-shadow(0 15px 14px #100703cc) brightness(.95) }
main::after { content: none }
.stock {
  position: relative;
  display: grid;
  grid-template-columns: 78% 22%;
  background: #ff643d;
  mask: radial-gradient(1.1cqw at 78% 0, transparent 96%, black) top / calc(100% - 6px) 51% no-repeat,
        radial-gradient(1.1cqw at 78% 100%, transparent 96%, black) bottom / calc(100% - 6px) 51% no-repeat,
        conic-gradient(from 45deg at left, black 90deg, transparent 0) left / 4px 7px repeat-y,
        conic-gradient(from 225deg at right, black 90deg, transparent 0) right / 4px 7px repeat-y;
}
.stock::after {
  background: linear-gradient(92deg, transparent 47%, #4c220b44 50%, #fff4 50.25%, transparent 53%), var(--grain);
  opacity: .85;
}
.face { padding: 3.2cqw 4cqw 3.6cqw }
.line, nav { display: flex; align-items: center; justify-content: space-between }
.line { text-transform: uppercase; font-weight: 800; letter-spacing: -.04em; font-size: 2.25cqw }
h1 { font-size: 6.1cqw; letter-spacing: -.055em; word-spacing: .09em; line-height: 1; text-transform: uppercase; font-weight: 900 }
.type { margin: 2.5cqw 0 1.2cqw }
.stub { border-left: .22cqw dashed; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 3.2cqw 0 4cqw }
.barcode { width: 56%; flex: 1; margin: 12% 0; background: repeating-linear-gradient(currentColor 0 .25cqw, transparent .25cqw .5cqw, currentColor .5cqw 1.2cqw, transparent 1.2cqw 1.42cqw, currentColor 1.42cqw 1.6cqw, transparent 1.6cqw 2cqw, currentColor 2cqw 2.45cqw, transparent 2.45cqw 3cqw) }
.stub b { font: bold 2cqw monospace; letter-spacing: .16em }
nav { margin-top: 2.25cqw; border-top: .28cqw solid; padding-top: 1.6cqw; font-size: max(16px, 2cqw); font-weight: 750; letter-spacing: -.035em }
a:first-child { background: #25152e; color: #ffedb4; padding: .5em .95em; border-radius: .18em }
a:first-child:focus-visible { outline-color: #25152e }
@media (max-height: 510px) {
  .desk { padding: 18px 0 }
  main { transform: rotate(-3deg) }
}
@media (max-width: 610px) {
  main { width: min(86vw, max(280px, 54svh), 420px); transform: rotate(-4deg) }
  .stock {
    display: block;
    mask: linear-gradient(black 0 0) center / 100% calc(100% - 6px) no-repeat,
          conic-gradient(from 135deg at top, black 90deg, transparent 0) top / 7px 4px repeat-x,
          conic-gradient(from -45deg at bottom, black 90deg, transparent 0) bottom / 7px 4px repeat-x;
  }
  .stock::after { background: linear-gradient(178deg, transparent 45%, #40180844 49%, #fff4 49.25%, transparent 52%), var(--grain) }
  .face { padding: 7cqw 6cqw 5cqw }
  .line { font-size: 4.2cqw }
  h1 { font-size: 11cqw }
  .type { margin: 7cqw 0 3cqw; height: 55cqw }
  nav { flex-direction: column; margin-top: 6cqw; border-width: 2px; padding-top: 6cqw; gap: 2cqw; font-size: max(17px, 5cqw) }
  a:first-child { width: 100% }
  .stub { padding: 5cqw 6cqw; border: none; border-top: 2px dashed; flex-direction: row }
  .stub .line { display: none }
  .barcode { margin: 0; height: 13cqw; flex: 0 0 67%; background: repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 4px, currentColor 4px 5px, transparent 5px 7px, currentColor 7px 12px, transparent 12px 14px) }
  .stub b { font-size: 5cqw }
}
`;

const serverError = `
<div class="stock">
  <div class="face">
    <div class="line"><span>mislavjc.com</span><span>Zagreb, HR</span></div>
    <h1 aria-label="500 — Server error">
      <svg class="type" viewBox="0 0 660 264" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <path id="zero" fill-rule="evenodd" d="M0 95Q0 0 97 0T194 95V163Q194 258 97 258T0 163ZM76 80V178Q76 201 97 201T118 178V80Q118 57 97 57T76 80Z"/>
          <g id="press" transform="translate(38 0) skewX(-7)">
            <path d="M14 4H194V61H77L74 92Q93 77 126 77Q201 77 201 161Q201 258 99 258Q0 258 0 179H76Q76 201 99 201Q125 201 125 164Q125 128 100 128Q81 128 76 144H5Z"/>
            <use href="#zero" x="210"/><use href="#zero" x="414"/>
          </g>
          <clipPath id="cut"><path d="M0 0H660V107H0ZM0 136H660V264H0Z"/></clipPath>
          <clipPath id="slip"><path d="M0 109H660V133H0Z"/></clipPath>
        </defs>
        <use href="#press" x="7" y="6" fill="#ffdd63"/>
        <g fill="currentColor">
          <use href="#press" clip-path="url(#cut)"/>
          <use href="#press" x="-14" clip-path="url(#slip)"/>
        </g>
      </svg>
      Server error
    </h1>
    <nav aria-label="Recovery">
      <a href="">Try again<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 11a8 8 0 1 0-1 5M14 10h6V4"/></svg></a>
      ${back}
    </nav>
  </div>
  <div class="stub" aria-hidden="true">
    <div class="line">Admit one</div>
    <div class="barcode"></div>
    <b>№ 500</b>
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
<style>${paper}${missing ? passport : ticket}</style>
</head>
<body>
<div class="desk"><main>${missing ? missingPage : serverError}</main></div>
</body>
</html>`;
}
