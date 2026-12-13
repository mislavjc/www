import { expect, test as base, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { rewriteHtml } from '../../worker/proxy';

const photo = readFileSync('public/binder3d/prints/01@m.webp').toString(
  'base64',
);
const gallery = `<html><head><style>
  #title { position:fixed; top:0; mix-blend-mode:difference; color:white }
  body { margin:0 }
  #canvas { display:grid; place-items:center; height:100vh }
  img { width:150px }
  </style></head><body>
  <h1 id="title">Photography</h1>
  <main id="canvas"><button onclick="this.textContent='Detail'">
    <img alt="Open photograph" src="data:image/webp;base64,${photo}">
  </button></main></body></html>`;

export const test = base.extend({
  page: async ({ page, baseURL }, run) => {
    let crashed = false;
    page.on('crash', () => {
      crashed = true;
    });
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== baseURL) return route.abort();
      if (url.pathname === '/__site/photography/')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(gallery, 'photography'),
        });
      if (url.pathname === '/__site/doseg/')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(
            '<html><head></head><body><h1>Doseg</h1></body></html>',
            'doseg',
          ),
        });
      return route.continue();
    });
    await run(page);
    expect(crashed, 'renderer crashed').toBe(false);
  },
});

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

export async function openPhoto(page: Page, touch = true) {
  const frame = page.frameLocator(
    'iframe[src="/__site/photography/"]:not([inert])',
  );
  await expect(frame.locator('#title')).toHaveCSS('mix-blend-mode', 'normal');
  const open = frame.getByRole('button', { name: 'Open photograph' });
  if (touch) await open.tap();
  else {
    const monitor = page.locator(
      'canvas[layoutsubtree] .scr:not(.dim) iframe[src="/__site/photography/"]',
    );
    await expect(monitor).toBeVisible();
    const box = (await monitor.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await expect(frame.getByText('Detail')).toBeVisible();
}
