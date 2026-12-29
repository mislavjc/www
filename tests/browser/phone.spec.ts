import { expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

import trails from '../../src/photos/trails.json' with { type: 'json' };

import { browseRecords, button, openPhoto, test } from './room';

for (const screen of ['css3d', 'hic']) {
  test(`the Mac keeps Ferry visible behind the Fuji (${screen})`, async ({
    page,
    browserName,
  }) => {
    test.skip(screen === 'hic' && browserName !== 'chromium');
    const ferry = new PNG({ width: 16, height: 12 });
    ferry.data.fill(0);
    for (let i = 0; i < ferry.data.length; i += 4) {
      ferry.data[i + 2] = 255;
      ferry.data[i + 3] = 255;
    }
    await page.route('**/sites/ferry.webp', (route) =>
      route.fulfill({ contentType: 'image/png', body: PNG.sync.write(ferry) }),
    );
    await page.route('**/__site/photography/api/photos', (route) =>
      route.fulfill({
        json: [{ id: trails.JPN[0], w: 640, h: 480, date: '2026-01-01' }],
      }),
    );
    await page.route('**/variants/grid/webp/**', (route) =>
      route.fulfill({ path: 'public/binder3d/prints/01@m.webp' }),
    );
    await page.goto(`/ferry?mode=day&screen=${screen}&reduced`);
    await button(page, 'Back to the desk').tap();
    const stage = page.locator('html.live #stage-body');
    await stage.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    const tab = page.locator('#project-tab-ferry');
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const visibleFerry = async () => {
      const { data, width } = PNG.sync.read(
        await page.screenshot({
          clip: { x: 220, y: 267, width: 70, height: 65 },
        }),
      );
      let top = 0,
        bottom = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 2] - data[i] <= 80) continue;
        const y = Math.floor(i / (4 * width));
        if (y < 18) top++;
        if (y >= 45) bottom++;
      }
      return { aboveCamera: top > 300, behindCamera: bottom > 500 };
    };
    const exposed = { aboveCamera: true, behindCamera: true };
    await expect.poll(visibleFerry).toEqual(exposed);
    await stage.tap({ position: { x: 57, y: 446 } });
    await expect(page.locator('.fuji-lcd a')).toHaveCount(1);
    await expect(page.locator('#screen-layer[hidden]')).toHaveCount(0);
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(visibleFerry)
      .toEqual({ aboveCamera: true, behindCamera: false });
    await button(page, 'Put camera back').tap();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect.poll(visibleFerry).toEqual(exposed);
  });
}

test('the rear camera display and marked stamps open their own photographs', async ({
  page,
}) => {
  let release!: () => void;
  const model = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested = false;
  await page.route('**/x100vi-*.glb', async (route) => {
    requested = true;
    await model;
    await route.continue();
  });
  await page.route('**/variants/grid/webp/**', (route) =>
    route.fulfill({ path: 'public/binder3d/prints/01@m.webp' }),
  );
  await page.route('**/__site/photography/api/photos', (route) =>
    route.fulfill({
      json: [...trails.JPN, ...trails.HRV].map((id) => ({
        id,
        w: 640,
        h: 480,
        date: '2026-01-01',
      })),
    }),
  );
  await page.goto('/?mode=day&reduced');
  const stage = page.locator('html.live #stage-body');
  await stage.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  const lcd = page.locator('.fuji-lcd a');
  expect(requested).toBe(false);
  await stage.tap({ position: { x: 57, y: 446 } });
  await expect.poll(() => requested).toBe(true);
  const status = page.locator('.fuji-tools').getByRole('status');
  await expect(status).toHaveText('Loading…');
  await expect(status).toHaveCSS('clip-path', 'inset(50%)');
  await expect(button(page, 'Put camera back')).toBeVisible();
  await expect(lcd).toHaveCount(0);
  release();
  await expect(lcd).toHaveCount(12);
  await expect(lcd.first()).toHaveAttribute(
    'href',
    `https://photography.mislavjc.com/photo/${trails.JPN[0]}`,
  );
  const enlarged = page.waitForResponse(`**/960/${trails.JPN[0]}.webp`);
  await lcd.first().tap();
  expect((await enlarged).ok()).toBe(true);
  const photo = page.locator('.fuji-photo');
  await expect(photo).toHaveAccessibleName(/^Photograph 1 of 12,/);
  await button(page, 'Previous photograph').tap();
  await expect(photo).toHaveAccessibleName(/^Photograph 12 of 12,/);
  await button(page, 'Next photograph').tap();
  await expect(photo).toHaveAccessibleName(/^Photograph 1 of 12,/);
  await page.keyboard.press('ArrowRight');
  await expect(photo).toHaveAccessibleName(/^Photograph 2 of 12,/);
  await page.keyboard.press('Escape');
  await expect(lcd.nth(1)).toBeFocused();
  await lcd.nth(6).tap();
  await expect(photo).toHaveAccessibleName(/^Photograph 7 of 12,/);
  await button(page, 'Back to grid').tap();
  await expect(lcd).toHaveCount(12);
  expect(page.context().pages()).toHaveLength(1);
  await button(page, 'Put camera back').tap();
  await expect(lcd).toHaveCount(0);
  const frames = page.locator('.contact-frames a');
  await stage.tap({ position: { x: 333, y: 472 } });
  for (const pageNumber of [1, 2]) {
    await expect(page.locator('.phone-detail')).toHaveText(
      `${pageNumber} of 8`,
    );
    await button(page, 'Next page').tap();
  }
  await expect(page.locator('.phone-detail')).toHaveText('3 of 8');
  await expect(button(page, 'Photographs from Croatia')).toBeAttached();
  await stage.tap({ position: { x: 70, y: 472 } });
  await expect(frames.first()).toHaveAttribute(
    'href',
    `https://photography.mislavjc.com/photo/${trails.HRV[0]}`,
  );
  await button(page, 'Back to passport').tap();
  await expect(page.locator('.phone-detail')).toHaveText('3 of 8');
});

test('two taps across the clock face change the rendered wall and repeat restores it', async ({
  page,
}) => {
  await page.goto('/?mode=night');
  await expect(page.locator('html.live')).toBeVisible();
  await page
    .locator('#stage')
    .evaluate((node) => node.scrollIntoView({ behavior: 'instant' }));
  const wall = async () => {
    const { data } = PNG.sync.read(
      await page.screenshot({ clip: { x: 70, y: 95, width: 12, height: 12 } }),
    );
    return data[1];
  };
  await expect.poll(wall).toBeLessThan(60);
  await page.touchscreen.tap(24, 251);
  await expect(page.getByRole('tooltip')).toContainText('Double-tap');
  await expect(page.locator('html[data-night]')).toBeAttached();
  await Promise.all([
    page.touchscreen.tap(11, 249),
    page.touchscreen.tap(36, 253),
  ]);
  await expect.poll(wall).toBeGreaterThan(80);
  await Promise.all([
    page.touchscreen.tap(24, 251),
    page.touchscreen.tap(24, 251),
  ]);
  await expect.poll(wall).toBeLessThan(60);
  await expect(page).toHaveURL(/\/\?mode=night$/);
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  await page.touchscreen.tap(195, 322);
  await expect(page).toHaveURL(/\/photography\?/);
});

test('ticket Share invokes the phone sheet, respects cancellation and falls back to copy', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      canShare: { value: () => !sessionStorage.shared },
      share: {
        value: ({ url }: ShareData) => {
          sessionStorage.shared = url;
          throw new DOMException('Cancel', 'AbortError');
        },
      },
      clipboard: {
        value: {
          writeText: (url: string) => {
            sessionStorage.copied = url;
          },
        },
      },
    });
  });
  await page.goto('/shows/yung-lean-2026-08-08?mode=day');
  await button(page, 'Share Yung Lean ticket').tap();
  expect(
    await page.evaluate(() => [sessionStorage.shared, sessionStorage.copied]),
  ).toEqual(['https://mislavjc.com/shows/yung-lean-2026-08-08', undefined]);
  await button(page, 'Next ticket').tap();
  const share = button(page, 'Share Bladee ticket');
  await share.tap();
  await expect(share).toHaveText('Copied');
  expect(await page.evaluate(() => sessionStorage.copied)).toBe(
    'https://mislavjc.com/shows/bladee-2026-08-08',
  );
});

test('record arrows stay put through repeated taps on a narrow phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await browseRecords(page, true);
});

test('Notes stays beside Top when the narrow footer becomes interactive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const footer = page.locator('footer');
  const notes = footer.getByRole('link', { name: 'Notes', exact: true });
  const top = footer.getByRole('link', { name: 'Back to top' });
  await page.route('**/_app/*.js', (route) => route.abort());
  await page.goto('/?mode=day');
  await page.evaluate(() => document.fonts.ready);
  await expect(notes).toHaveAttribute('href', '/notes');
  await expect(top.locator('.ft-short')).toHaveText('Top');
  await expect(top.locator('.ft-short')).toBeVisible();
  const before = await notes.boundingBox();
  await page.unroute('**/_app/*.js');
  await page.goto('/?mode=night');
  await expect(footer.locator('time[datetime]')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
  expect(await notes.boundingBox()).toEqual(before);
  const end = (await top.boundingBox())!;
  expect(end.x).toBeGreaterThanOrEqual(before!.x + before!.width);
  expect(end.x + end.width).toBeLessThanOrEqual(320);
  expect(before!.y).toBeGreaterThanOrEqual(end.y);
  expect(before!.y).toBeLessThan(end.y + end.height);
  await notes.tap();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

for (const screen of [390, 320]) {
  test(`the phone toolbar never shifts between places at ${screen}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: screen, height: 844 });
    test.setTimeout(180_000);
    await page.route('**/__site/photography/api/photos', (route) =>
      route.fulfill({
        json: [{ id: trails.JPN[0], w: 640, h: 480, date: '2026-01-01' }],
      }),
    );
    await page.route('**/variants/grid/webp/**', (route) =>
      route.fulfill({ path: 'public/binder3d/prints/01@m.webp' }),
    );
    await page.addInitScript(() => {
      const shifts: string[] = [];
      Object.assign(window, { shifts });
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & {
            value: number;
          })[])
            if (entry.value) shifts.push(`${location.pathname} ${entry.value}`);
        }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/?mode=day');
    await expect(page.locator('html.live')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator('#stage')
      .evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
    const go = (path: string) =>
      page.evaluate((to) => {
        const { __app } = window as unknown as {
          __app: { go: (path: string) => void };
        };
        __app.go(to);
        return new Promise<{ x: number; width: number }[]>((resolve) => {
          const seen: { x: number; width: number }[] = [];
          const sample = () => {
            const row = document.querySelector('.phone-row');
            if (row) {
              const { x, width } = row.getBoundingClientRect();
              seen.push({ x, width });
            }
            if (!row?.querySelector('.phone-wait')) return resolve(seen);
            requestAnimationFrame(sample);
          };
          requestAnimationFrame(() => requestAnimationFrame(sample));
        });
      }, path);
    for (const path of [
      '/table',
      '/passport',
      '/table',
      '/photographs',
      '/photographs/3',
      '/photographs',
      '/table',
      '/shows',
      '/table',
      '/',
      '/top-artists',
      '/top-artists/3',
      '/top-artists',
      '/',
      '/passport',
      '/',
    ]) {
      const [first, ...rest] = await go(path);
      for (const box of rest) {
        expect(box.x, path).toBeCloseTo(first.x, 0);
        expect(Math.abs(box.width - first.width), path).toBeLessThan(1);
      }
    }
    await go('/ferry');
    await button(page, 'Back to the desk').press('Enter');
    await expect(page.locator('.phone-row')).toBeVisible();
    await button(page, 'Pick up the Fujifilm camera').press('Enter');
    await expect(page.locator('.fuji-lcd a')).toHaveCount(1);
    await button(page, 'Put camera back').press('Enter');
    await expect(page.locator('.fuji-tools')).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { shifts: string[] }).shifts,
      ),
    ).toEqual([]);
  });
}

test('compact phone controls keep separate touch targets and exposed tickets are tappable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?mode=day&reduced');
  await expect(page.locator('html.live')).toBeVisible();
  const toolbar = page.locator('.phone-row');
  const check = async () => {
    const bounds = await toolbar.boundingBox();
    expect(bounds!.width).toBeLessThan(300);
    let edge = 0;
    for (const control of await toolbar.getByRole('button').all()) {
      const rect = (await control.boundingBox())!;
      expect(rect.x).toBeGreaterThanOrEqual(edge - 0.1);
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      edge = rect.x + rect.width;
      expect(edge).toBeLessThanOrEqual(320);
    }
  };
  await check();
  await button(page, 'Shows').tap();
  await expect(page.locator('.phone-detail')).toHaveText('Ticket 1 of 22');
  await check();
  await page
    .locator('#stage')
    .evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await page.touchscreen.tap(160, 365);
  await expect(page.locator('.phone-detail')).toHaveText('Ticket 2 of 22');
  await page.touchscreen.tap(160, 177);
  await expect(page.locator('.phone-detail')).toHaveText('Ticket 1 of 22');
  await button(page, 'Previous ticket').tap();
  await expect(page.locator('.phone-detail')).toHaveText('Ticket 22 of 22');
  await check();
  await button(page, 'Table').tap();
  await expect(button(page, 'Desk')).toBeVisible();
  await check();
});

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
  await page.evaluate(() => {
    const stage = document.querySelector('#stage')!;
    window.scrollBy({
      top: stage.getBoundingClientRect().top - 80,
      behavior: 'instant',
    });
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await openPhoto(page);
  await expect(button(page, 'Back to the desk')).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Back to the desk').tap();
  await expect(button(page, 'Projects')).toBeInViewport();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(button(page, 'Projects')).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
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

test('Ferry has a linked capture when live projects are unavailable', async ({
  page,
}) => {
  await page.goto('/ferry?nolive');
  const fallback = page.locator('.pb-cap a');
  await expect(fallback).toHaveAttribute('href', 'https://ferry.mislavjc.com');
  await expect
    .poll(() =>
      fallback
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.locator('.pb-count')).toHaveText('3 of 9');
});

test('Stoop browses live but deploys and signs in on its own site', async ({
  page,
  context,
}) => {
  await context.route('https://stoop.run/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Stoop</h1>' }),
  );
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.url());
  });
  await page.goto('/stoop?mode=day');
  const stoop = page.frameLocator('iframe[title="stoop"]:not([inert])');
  for (const [name, url] of [
    ['Guestbook', 'https://stoop.run/'],
    ['Sign in', 'https://stoop.run/login'],
  ]) {
    const popup = page.waitForEvent('popup');
    await stoop.getByRole('button', { name }).tap();
    const opened = await popup;
    await expect(opened).toHaveURL(url);
    await opened.close();
    await expect(page.locator('.pb-pill')).toHaveText('stoop.run');
  }
  await stoop.getByRole('button', { name: 'About' }).tap();
  await expect(page.locator('.pb-pill')).toHaveText('stoop.run/about');
  expect(writes.filter((url) => url.includes('/api/anon'))).toEqual([]);
});

test('Projects, site switching and passport', async ({ page }) => {
  await page.goto('/?mode=day');
  await expect(page.locator('html.live')).toBeVisible();
  await button(page, 'Projects').tap();
  await openPhoto(page);
  await button(page, 'Next tab').tap();
  await expect(page).toHaveURL(/\/stoop/);
  await expect(page.locator('.pb-count')).toHaveText('2 of 9');
  const stoop = page.frameLocator('iframe[title="stoop"]:not([inert])');
  await expect(stoop.getByRole('heading')).toHaveText('stoop');
  await button(page, 'Next tab').tap();
  await expect(page).toHaveURL(/\/ferry/);
  await expect(page.locator('.pb-count')).toHaveText('3 of 9');
  const ferry = page.frameLocator('iframe[src="/__site/ferry/"]:not([inert])');
  await ferry.getByRole('link', { name: 'Changelog' }).tap();
  await expect(ferry.getByRole('heading')).toHaveText('Changelog');
  await expect(page.locator('.pb-pill')).toHaveText(
    'ferry.mislavjc.com/changelog',
  );
  await button(page, 'Next tab').tap();
  await expect(page).toHaveURL(/\/rack/);
  await expect(page.locator('.pb-count')).toHaveText('4 of 9');
  const rack = page.frameLocator('iframe[title="Rack"]:not([inert])');
  await rack.getByText('Amazing Stories').tap();
  await expect(page.locator('.pb-pill')).toHaveText(
    'rack.mislavjc.com/amazing-stories/1',
  );
  await rack.getByText('Back to covers').tap();
  await expect(page.locator('.pb-pill')).toHaveText('rack.mislavjc.com');
  await button(page, 'Next tab').tap();
  await expect(page).toHaveURL(/\/doseg/);
  await expect(
    page
      .frameLocator('iframe[src="/__site/doseg/"]:not([inert])')
      .getByText('Doseg'),
  ).toBeVisible();
  await button(page, 'Previous tab').tap();
  await expect(page).toHaveURL(/\/rack/);
  await expect(rack.getByRole('heading')).toHaveText('Rack');
  await button(page, 'Previous tab').tap();
  await expect(page).toHaveURL(/\/ferry/);
  await expect(ferry.getByRole('heading')).toHaveText('Ferry');
  await button(page, 'Previous tab').tap();
  await expect(page).toHaveURL(/\/stoop/);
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

test('tickets and passport open independently on the desk and table', async ({
  page,
}) => {
  await page.goto('/?mode=day&reduced');
  const stage = page.locator('html.live #stage-body');
  await stage.evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  for (const [view, ticket, passport] of [
    ['desk', { x: 325, y: 512 }, { x: 333, y: 472 }],
    ['table', { x: 310, y: 465 }, { x: 331, y: 406 }],
  ] as const) {
    await stage.tap({ position: ticket });
    await expect(page.locator('.phone-detail')).toHaveText('Ticket 1 of 22');
    await button(page, 'Table').tap();
    await expect(button(page, 'Passport')).toBeVisible();
    if (view === 'desk') {
      await button(page, 'Desk').tap();
      await expect(button(page, 'Records')).toBeVisible();
    }
    await stage.tap({ position: passport });
    await expect(page.locator('.phone-detail')).toHaveText('1 of 8');
    await button(page, 'Table').tap();
    await expect(button(page, 'Passport')).toBeVisible();
  }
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
  await poster.tap({ position: { x: 325, y: 512 } });
  await expect(page.locator('.still-ticket output')).toContainText(
    'Ticket 1 of 22',
  );
  await button(page, 'Back to desk').tap();
  await poster.tap({ position: { x: 333, y: 472 } });
  await expect(page).toHaveURL(/\/passport$/);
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

test('delayed content becomes tappable before a stalled image loads', async ({
  page,
}) => {
  const { rewriteHtml } = await import('../../worker/proxy');
  await page.route('**/__site/doseg/hung.png', () => {});
  await page.route('**/__site/doseg/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: rewriteHtml(
        `<html><head></head><body>
          <img src="/__site/doseg/hung.png">
          <button hidden onclick="this.textContent='Tapped'">Doseg</button>
        </body></html>`,
        'doseg',
      ),
    }),
  );
  await page.goto('/doseg', { waitUntil: 'domcontentloaded' });
  const frame = page.frameLocator('.pb-live');
  const action = frame.locator('button');
  await expect(frame.locator('html')).toHaveCSS(
    'overscroll-behavior',
    'contain',
  );
  await action.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await expect(page.locator('.pb-loading')).toBeVisible();
  await action.evaluate((el) => el.removeAttribute('hidden'));
  await expect(page.locator('.pb-live:not([inert])')).toBeVisible({
    timeout: 3000,
  });
  await action.tap();
  await expect(action).toHaveText('Tapped');
  expect(await action.evaluate(() => document.readyState)).toBe('interactive');
  await expect(page.locator('#c')).toBeAttached({ timeout: 2500 });
});

async function expectDosegCapture(page: Page) {
  await expect(page.locator('.pb-cap a')).toHaveAttribute(
    'href',
    'https://doseg.hr',
    { timeout: 12000 },
  );
  await expect(page.locator('.pb-loading, .pb-live')).toHaveCount(0);
  await expect(page.locator('#c')).toBeAttached();
}

test('stalled worker registration cannot block a phone deep link', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const register = navigator.serviceWorker.register.bind(
      navigator.serviceWorker,
    );
    navigator.serviceWorker.register = async (...args) => {
      await new Promise<void>((resolve) =>
        window.addEventListener('release', () => resolve()),
      );
      return register(...args);
    };
  });
  await page.goto('/doseg');
  await expect(page.locator('.pb-loading')).toBeVisible();
  await expect(page.locator('.pb-live, #c')).toHaveCount(0);
  await expectDosegCapture(page);
  await page.evaluate(() => window.dispatchEvent(new Event('release')));
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          (await navigator.serviceWorker.getRegistration('/__site/'))?.active
            ?.state,
      ),
    )
    .toBe('activated');
  await expectDosegCapture(page);
});

test('an unanswered proxy navigation gives way to the capture', async ({
  page,
}) => {
  await page.route('**/__site/doseg/', () => {});
  await page.goto('/doseg', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.pb-live[inert]')).toBeAttached();
  await expectDosegCapture(page);
});

test('a failed proxy response falls back without waiting for the deadline', async ({
  page,
}) => {
  await page.route('**/__site/doseg/', (route) =>
    route.fulfill({
      status: 502,
      contentType: 'text/plain',
      body: 'Unavailable',
    }),
  );
  await page.goto('/doseg', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.pb-cap')).toBeVisible({ timeout: 4000 });
  await expectDosegCapture(page);
});

test('leaving a stalled tab cancels its preview and deadline', async ({
  page,
}) => {
  await page.route('**/__site/stamped/', () => {});
  await page.goto('/doseg');
  await expect(page.locator('.pb-live:not([inert])')).toBeVisible();
  await button(page, 'Next tab').tap();
  await expect(page.locator('.pb-live[inert]')).toBeAttached();
  await button(page, 'Previous tab').tap();
  await expect(page.locator('.pb-live:not([inert])')).toBeVisible();
  await button(page, 'Next tab').tap();
  await expect(page.locator('.pb-live[inert]')).toBeAttached();
  await button(page, 'Back to the desk').tap();
  await expect(button(page, 'Projects')).toBeVisible();
  await expect(page.locator('.pb')).toHaveCount(0);
});
