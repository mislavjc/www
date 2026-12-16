import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { shows, ticketPath } from '../src/tickets/shows';

const bundle = await Bun.build({
  entrypoints: ['src/tickets/print.ts'],
  target: 'browser',
});
if (!bundle.success) throw new AggregateError(bundle.logs);
const source = `data:text/javascript;base64,${Buffer.from(await bundle.outputs[0].arrayBuffer()).toString('base64')}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  mkdirSync('public/assets/cards/shows', { recursive: true });
  for (const [index, show] of shows.entries()) {
    const jpeg = await page.evaluate(
      async ({ moduleUrl, n }) => {
        const { face, paper } = await import(moduleUrl);
        const canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 630;
        const c = canvas.getContext('2d');
        c.fillStyle = '#272522';
        c.fillRect(0, 0, 1200, 630);
        c.translate(600, 315);
        c.rotate(-0.025);
        c.scale(1.06, 1.06);
        c.translate(-500, -250);
        c.save();
        c.shadowColor = '#0009';
        c.shadowBlur = 21;
        c.shadowOffsetY = 12;
        paper(c, n);
        c.fill();
        c.restore();
        face(c, n, true);
        return canvas.toDataURL('image/jpeg', 0.86).split(',')[1];
      },
      { moduleUrl: source, n: index + 1 },
    );
    writeFileSync(
      `public/assets/cards${ticketPath(show)}.jpg`,
      Buffer.from(jpeg, 'base64'),
    );
  }
} finally {
  await browser.close();
}
