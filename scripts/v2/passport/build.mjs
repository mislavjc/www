// Builds the passport rasters in public/v2/passport/ (run: node scripts/v2/passport/build.mjs).
// Port of handoffs/passport/motion-prototype/gen (gen.mjs + raster.mjs) with the H-free stamps
// from stamps.mjs and the v2-book column packing (visa2.mjs / visa7.mjs). Needs a local Chrome
// (CHROME env, defaults to chromium on PATH) and network access for Google Fonts.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

import { coverInner } from './cover2.mjs';
import { innerCoverInner, page2, PH, PW } from './pages2.mjs';
import { STAMPS } from './stamps.mjs';

const HERE = new URL('./', import.meta.url).pathname;
const OUT = path.resolve(HERE, '../../../public/v2/passport');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'passport-'));
const CHROME = process.env.CHROME || 'chromium';
fs.mkdirSync(OUT + '/pages', { recursive: true });

// visa pages: column packing from visa2.mjs, H-free snippets, visa7's second strike on Denmark
const dims = (iso) => {
  const m = STAMPS[iso].match(/width:(\d+)px;height:(\d+)px/);
  return [+m[1], +m[2]];
};
const stamp = (iso, cx, cy, s, dr, extra = false) => {
  let h = STAMPS[iso];
  const m = h.match(
    /^<div layer-name="([^"]+)" style="position:relative;width:(\d+)px;height:(\d+)px;transform:rotate\((-?[\d.]+)deg\)/,
  );
  const w = +m[2],
    hh = +m[3],
    W = Math.round(w * s),
    H = Math.round(hh * s),
    rot = +m[4] + dr;
  h = h.replace(
    m[0],
    '<div layer-name="' +
      m[1] +
      '" style="position:absolute;left:' +
      Math.round(cx - W / 2) +
      'px;top:' +
      Math.round(cy - H / 2) +
      'px;width:' +
      W +
      'px;height:' +
      H +
      'px;transform:rotate(' +
      rot +
      'deg)' +
      (extra ? ';opacity:0.32' : ''),
  );
  h = h.replace(
    '<svg width="' + w + '" height="' + hh + '"',
    '<svg width="' + W + '" height="' + H + '"',
  );
  if (extra)
    h = h
      .replace(new RegExp(iso + '_', 'g'), iso + 'x_')
      .replace(';opacity:0.96', '');
  return h;
};
let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
};
const layout = (list, side, top = 66, bottom = 622) => {
  const inner = side === 'L' ? [122, 350] : [128, 356];
  let out = '';
  [0, 1].forEach((c) => {
    const col = list.filter((_, i) => i % 2 === c);
    const bs = col.map((i) => Math.min(0.82, 204 / dims(i)[0]));
    const hb = col.map((i, k) => dims(i)[1] * bs[k]);
    const T = hb.reduce((x, y) => x + y, 0);
    const avail = bottom - top;
    const f = T > avail * 0.97 ? (avail * 0.97) / T : 1;
    const gap = (avail - T * f) / col.length;
    let y = top + gap / 2 + (c ? Math.max(gap, 0) / 3 : 0);
    col.forEach((iso, k) => {
      const h = hb[k] * f;
      const half = (dims(iso)[0] * bs[k] * f) / 2 + 14;
      const x = Math.min(PW - half, Math.max(half, inner[c] + rnd() * 16));
      const dr = rnd() * 5;
      out += stamp(iso, x, y + h / 2, bs[k] * f, dr);
      if (iso === 'DNK')
        out += stamp(iso, x + 3.5, y + h / 2 - 2.5, bs[k] * f, dr + 0.7, true);
      y += h + gap;
    });
  });
  return out;
};
const LISTS = [
  ['AUT', 'BEL', 'BIH', 'BGR', 'HRV', 'CYP', 'CZE', 'DNK'],
  ['FIN', 'FRA', 'DEU', 'GRC', 'HUN', 'IRL', 'ITA', 'LIE'],
  ['MLT', 'MCO', 'NLD', 'NOR', 'POL', 'PRT', 'ROU', 'SMR'],
  ['SRB', 'SVK', 'SVN', 'ESP', 'SWE', 'CHE', 'TUR', 'GBR', 'VAT'],
  ['ISR', 'MAR', 'CAN', 'USA', 'ARG', 'BRA', 'PRY', 'URY'],
  ['JPN', 'MYS', 'SGP', 'THA', 'VNM', 'CHN'],
];
if (new Set(LISTS.flat()).size !== Object.keys(STAMPS).length)
  throw new Error('every country needs a visa page');
const sticker =
  '<img src="data:image/png;base64,' +
  fs.readFileSync(HERE + 'assets/sticker.png').toString('base64') +
  '" style="position:absolute;left:20px;top:415px;width:436px;height:209px" alt="">';
const VISAS = 'VIZE · VISAS';
const pages = {};
for (let i = 0; i < 6; i++) {
  const n = 4 + i;
  const side = n % 2 ? 'R' : 'L';
  pages['p' + n] = page2(
    'Page ' + n,
    side,
    n,
    VISAS,
    n === 9 ? layout(LISTS[5], 'R', 66, 410) + sticker : layout(LISTS[i], side),
  );
}
pages.ic =
  '<svg width="' +
  PW +
  '" height="' +
  PH +
  '" viewBox="3 3 474 676" preserveAspectRatio="none" style="display:block">' +
  innerCoverInner('ic') +
  '</svg>';
pages.ib =
  '<svg width="' +
  PW +
  '" height="' +
  PH +
  '" viewBox="3 3 474 676" preserveAspectRatio="none" style="display:block;transform:scaleX(-1)">' +
  innerCoverInner('ib') +
  '</svg>';

// cover base and foil mask (gen.mjs)
const tr = JSON.parse(fs.readFileSync(HERE + 'ref/traced.json'));
const em = JSON.parse(fs.readFileSync(HERE + 'ref/emblem.json'));
const coverSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1477" viewBox="0 0 1040 1477">' +
  coverInner('cv') +
  '</svg>';
const wf = (d) => '<path d="' + d + '" fill="#fff" fill-rule="evenodd"/>';
const crown = em.crown
  .split('#FED286')
  .join('#fff')
  .split('#222025')
  .join('#000');
const shield = em.shield
  .split('#FED286')
  .join('#fff')
  .split('#222025')
  .join('#000');
const maskSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1477" viewBox="0 0 1040 1477"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1040" height="1477"><g transform="' +
  em.ct +
  '">' +
  crown +
  '</g><g transform="' +
  em.st +
  '">' +
  shield +
  '</g></mask></defs>' +
  wf(tr.europska) +
  wf(tr.republika) +
  wf(tr.putovnica) +
  wf(tr.chip) +
  '<rect width="1040" height="1477" fill="#fff" mask="url(#m)"/></svg>';

// raster with headless Chrome, then webp with sharp
const FONTS =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Roboto+Condensed:wght@700&family=Noto+Sans+JP:wght@700&display=block';
const shoot = (name, body, w, h, scale, transparent = false) => {
  const file = path.join(TMP, name + '.html');
  fs.writeFileSync(
    file,
    '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="' +
      FONTS +
      '"><style>html,body{margin:0;background:' +
      (transparent ? 'transparent' : '#F7F6F2') +
      ';overflow:hidden}</style></head><body><div style="position:relative;width:' +
      w +
      'px;height:' +
      h +
      'px;overflow:hidden">' +
      body +
      '</div></body></html>',
  );
  const png = path.join(TMP, name + '.png');
  execFileSync(
    CHROME,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=' + scale,
      '--window-size=' + w + ',' + h,
      '--virtual-time-budget=15000',
      ...(transparent ? ['--default-background-color=00000000'] : []),
      '--screenshot=' + png,
      'file://' + file,
    ],
    { stdio: 'ignore' },
  );
  return png;
};
const webp = async (src, dst, width, opts) => {
  await sharp(src).resize({ width }).webp(opts).toFile(dst);
  console.log(
    path.relative(OUT, dst),
    (fs.statSync(dst).size / 1024).toFixed(0) + ' kB',
  );
};
const pageOut = async (id, src) => {
  await webp(src, OUT + '/pages/' + id + '@2x.webp', PW * 2, { quality: 78 });
  await webp(src, OUT + '/pages/' + id + '@1x.webp', PW, { quality: 82 });
};

for (const [id, html] of Object.entries(pages))
  await pageOut(id, shoot(id, html, PW, PH, 2));
for (const id of ['p1', 'p2', 'p3'])
  await pageOut(id, HERE + 'assets/' + id + '.png');
const cover = shoot('cover', coverSvg, 1040, 1477, 1);
await webp(cover, OUT + '/cover@2x.webp', 960, { quality: 82 });
await webp(cover, OUT + '/cover@1x.webp', 480, { quality: 84 });
await webp(
  shoot('mask', maskSvg, 1040, 1477, 1, true),
  OUT + '/foil-mask.webp',
  960,
  { lossless: true },
);
fs.rmSync(TMP, { recursive: true });
