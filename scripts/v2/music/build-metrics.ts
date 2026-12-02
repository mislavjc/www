import { writeFileSync } from 'node:fs';
import { parse } from 'opentype.js';

const FACES = {
  anton: 'Anton',
  oswald: 'Oswald:wght@600',
  sixCaps: 'Six+Caps',
  archivoWide: 'Archivo:wdth,wght@125,900',
  archivoCondensed: 'Archivo:wdth,wght@62.5,900',
  archivoHeavy: 'Archivo:wght@800',
};

const CHARS = Array.from(
  new Set(
    (
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ·&-.,'!?$/+:()#@*" +
      Array.from({ length: 0x17f - 0xc0 + 1 }, (_, i) =>
        String.fromCodePoint(0xc0 + i),
      ).join('')
    ).toUpperCase(),
  ),
);
const KERN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');

const load = async (family: string) => {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${family}`,
    { headers: { 'User-Agent': 'Mozilla/4.0' } },
  ).then((r) => r.text());
  const url = css.match(/url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) throw new Error(`no ttf for ${family}`);
  return parse(await fetch(url).then((r) => r.arrayBuffer()));
};

const metrics: Record<string, unknown> = {};
for (const [key, family] of Object.entries(FACES)) {
  const font = await load(family);
  const em = font.unitsPerEm;
  const round = (v: number) => Math.round((v / em) * 10000) / 10000;
  const advances: Record<string, number> = {};
  for (const ch of CHARS) {
    const glyph = font.charToGlyph(ch);
    if (glyph.index === 0) continue;
    advances[ch] = round(glyph.advanceWidth ?? 0);
  }
  const kerning: Record<string, number> = {};
  for (const a of KERN) {
    for (const b of KERN) {
      const value = font.getKerningValue(
        font.charToGlyph(a),
        font.charToGlyph(b),
      );
      if (value) kerning[a + b] = round(value);
    }
  }
  metrics[key] = { advances, kerning };
}

writeFileSync(
  new URL('../../../lib/v2/music/flyer-metrics.json', import.meta.url),
  `${JSON.stringify(metrics)}\n`,
);
