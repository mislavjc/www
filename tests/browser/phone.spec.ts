import { expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

import { button, openPhoto, test } from './room';

test('a cold poster tap survives startup and rotation', async ({ page }) => {
  let release!: () => void;
  const modules = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_app/index-*.js', async (route) => {
    await modules;
    await route.continue();
  });
  await page.goto('/?mode=day', { waitUntil: 'commit' });
  try {
    await page.locator('#poster').tap({ position: { x: 195, y: 320 } });
    await expect(page.locator('#poster output')).toHaveText(
      'Loading projects…',
    );
    await expect(page).toHaveURL(/\/photography\?mode=day/);
  } finally {
    release();
  }
  await openPhoto(page);
  await button(page, 'Next tab').tap();
  await button(page, 'Previous tab').tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await openPhoto(page);
  await expect(button(page, 'Back to the desk')).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Back to the desk').tap();
  await expect(button(page, 'Projects')).toBeInViewport();
});

async function bluePortraitPixels(page: Page) {
  const shot = await page.screenshot({
    clip: { x: 200, y: 340, width: 60, height: 80 },
  });
  const { data } = PNG.sync.read(shot);
  let blue = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 2] - data[i] > 60) blue++;
  return blue;
}

test('Projects, site switching and passport', async ({ page }) => {
  await page.goto('/?mode=day');
  await expect(page.locator('html.live')).toBeVisible();
  await button(page, 'Projects').tap();
  await openPhoto(page);
  await button(page, 'Next tab').tap();
  await expect(page).toHaveURL(/\/doseg/);
  await expect(
    page
      .frameLocator('iframe[src="/__site/doseg/"]:not([inert])')
      .getByText('Doseg'),
  ).toBeVisible();
  await button(page, 'Previous tab').tap();
  await expect(page).toHaveURL(/\/photography/);
  await openPhoto(page);
  await button(page, 'Back to the desk').tap();
  await button(page, 'Passport').tap();
  await expect(page.locator('.phone-detail')).toHaveText('1 of 8');
  await page.locator('#stage').scrollIntoViewIfNeeded();
  await expect.poll(() => bluePortraitPixels(page)).toBeLessThan(100);
  await button(page, 'Next page').tap();
  await expect(page.locator('.phone-detail')).toHaveText('2 of 8');
  await expect.poll(() => bluePortraitPixels(page)).toBeGreaterThan(300);
  await button(page, 'Previous page').tap();
  await expect(page.locator('.phone-detail')).toHaveText('1 of 8');
  await expect.poll(() => bluePortraitPixels(page)).toBeLessThan(100);
  await button(page, 'Table').tap();
  await button(page, 'Desk').tap();
  await expect(button(page, 'Projects')).toBeVisible();
});

test('WebGL refusal leaves the desk tappable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'transferControlToOffscreen',
      { value: undefined },
    );
    const prototype = HTMLCanvasElement.prototype;
    prototype.getContext = new Proxy(Reflect.get(prototype, 'getContext'), {
      apply(target, canvas, args: unknown[]) {
        return String(args[0]).includes('webgl')
          ? null
          : Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto('/');
  const poster = page.locator('html.broken #poster');
  await poster.tap({ position: { x: 195, y: 320 } });
  await openPhoto(page);
  await button(page, 'Back to the desk').tap();
  await expect(button(page, 'Retry 3D')).toBeVisible();
});

async function advance(page: Page, frames: number) {
  await page.evaluate(async (n) => {
    const { __step } = window as unknown as {
      __step: (frames: number) => Promise<void>;
    };
    while (n > 0) {
      await __step(Math.min(n, 8));
      n -= 8;
    }
  }, frames);
}

async function scene(page: Page) {
  const shot = await page.screenshot({
    clip: { x: 20, y: 235, width: 350, height: 300 },
  });
  return PNG.sync.read(shot).data;
}

function difference(a: Buffer, b: Buffer) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

test('a returning print cannot cover the next sleeve', async ({ page }) => {
  await page.goto('/photographs?clock=fixed&mode=day');
  await expect(page.locator('html.live')).toBeVisible();
  await advance(page, 90);
  await expect(page.locator('.phone-detail')).toHaveText('1 of 8');
  const first = await scene(page);
  await page.touchscreen.tap(285, 410);
  await expect(page).toHaveURL(/\/photographs\/1/);
  await advance(page, 90);
  const zoom = await scene(page);
  const zoomDelta = difference(first, zoom);
  expect(zoomDelta).toBeGreaterThan(15);
  await button(page, 'Photos').tap();
  await button(page, 'Next sleeve').tap();
  await advance(page, 1);
  await expect(page.locator('.phone-detail')).toHaveText('2 of 8');
  await expect
    .poll(async () => difference(first, await scene(page)), {
      message:
        'The first frame of the turn must show the album without the lifted print',
    })
    .toBeLessThan(zoomDelta / 4);
  await advance(page, 90);
  const second = await scene(page);
  expect(difference(first, second)).toBeGreaterThan(5);
  expect(difference(second, zoom)).toBeGreaterThan(zoomDelta / 2);
  await button(page, 'Previous sleeve').tap();
  await expect(page.locator('.phone-detail')).toHaveText('1 of 8');
});
