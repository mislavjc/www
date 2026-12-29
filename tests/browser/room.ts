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
      if (url.pathname === '/__site/ferry/')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(
            '<html><head></head><body><h1>Ferry</h1><a href="/changelog">Changelog</a></body></html>',
            'ferry',
          ),
        });
      if (url.pathname === '/__site/ferry/changelog')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(
            '<html><head></head><body><h1>Changelog</h1></body></html>',
            'ferry',
          ),
        });
      if (url.pathname === '/__site/stoop/')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(
            `<html><head></head><body><h1>stoop</h1>
            <button onclick="fetch('/api/anon/projects',{method:'POST'})">Guestbook</button>
            <button onclick="history.pushState(null,'','/login')">Sign in</button>
            <button onclick="history.pushState(null,'','/about')">About</button></body></html>`,
            'stoop',
          ),
        });
      if (url.pathname === '/__site/rack/')
        return route.fulfill({
          contentType: 'text/html',
          body: rewriteHtml(
            `<html><head></head><body><h1>Rack</h1>
            <button onclick="history.pushState(null,'','/amazing-stories/1')">Amazing Stories</button>
            <button onclick="history.back()">Back to covers</button></body></html>`,
            'rack',
          ),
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

export async function browseRecords(page: Page, touch: boolean) {
  await page.goto(`/top-artists/1?mode=${touch ? 'night' : 'day'}`);
  await expect(page.locator('html.live')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const prev = button(page, 'Previous record');
  const next = button(page, 'Next record');
  await expect(next).toBeVisible();
  const measure = () =>
    prev.evaluate((el) => {
      const label = el.nextElementSibling!;
      const controls = [el, label.nextElementSibling!];
      return {
        boxes: controls.flatMap((control) =>
          [control, control.querySelector('svg')!].map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x, y, width, height };
          }),
        ),
        clipped: [...label.children].some(
          (line) => line.scrollWidth > line.clientWidth + 1,
        ),
      };
    });
  const start = await measure();
  expect(start.clipped).toBe(false);
  const visited = new Set<string>();
  for (const index of [2, 0]) {
    const { x, y, width, height } = start.boxes[index];
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(touch ? 44 : 40);
    const cx = x + width / 2;
    const cy = y + height / 2;
    for (let n = 0; n < 8; n++) {
      const before = page.url();
      visited.add(before);
      if (touch) await page.touchscreen.tap(cx, cy);
      else {
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        expect(await measure()).toEqual(start);
        await page.mouse.up();
      }
      await expect(page).not.toHaveURL(before);
      expect(await measure()).toEqual(start);
    }
    await expect(page).toHaveURL(/\/top-artists\/1\?/);
    expect(visited.size).toBe(8);
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  expect(await measure()).toEqual(start);
}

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
