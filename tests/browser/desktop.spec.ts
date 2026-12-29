import { expect } from '@playwright/test';

import { SITES } from '../../src/places';
import { shows, ticketPath } from '../../src/tickets/shows';

import { openPhoto, test } from './room';

test('the monitor hint follows the displayed project through Fuji playback', async ({
  page,
}) => {
  await page.route('**/__site/photography/api/photos', (route) =>
    route.fulfill({
      json: [
        {
          id: '00000000-0000-7000-8000-000000000001',
          w: 640,
          h: 480,
          date: '2026-01-01',
        },
      ],
    }),
  );
  await page.route('**/variants/grid/webp/**', (route) =>
    route.fulfill({ path: 'public/binder3d/prints/01@m.webp' }),
  );
  await page.goto('/?screen=css3d&mode=day&reduced');
  const canvas = page.locator('html.live #c');
  const monitor = async (name: string) => {
    await expect(
      page.locator(`#project-tab-${name.toLowerCase()}`),
    ).toHaveAttribute('aria-selected', 'true');
    await canvas.hover({ position: { x: 30, y: 30 } });
    await canvas.hover();
    await expect(page.getByRole('tooltip')).toHaveText(`Projects${name}`);
  };
  await monitor('Photography');
  for (const project of ['Stoop', 'Ferry', 'Rack']) {
    await canvas.click();
    await expect(page.locator('[data-at="screen"]')).toBeVisible();
    await page.locator(`#project-tab-${project.toLowerCase()}`).press('Enter');
    await expect(page).toHaveURL(new RegExp(`/${project.toLowerCase()}\\?`));
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-at="desk"]')).toBeVisible();
    await monitor(project);
  }
  await page
    .getByRole('button', { name: 'Pick up the Fujifilm camera' })
    .press('Enter');
  await expect(page.locator('.fuji-lcd a')).toHaveCount(1);
  await page.getByRole('button', { name: 'Put camera back' }).click();
  await monitor('Rack');
});

test('sentence previews fade out beside the last trigger on every frame', async ({
  page,
}) => {
  await page.goto('/');
  await page.addStyleTag({
    content: '.card[data-ending-style] { transition-duration: 1s; }',
  });
  const card = page.locator('.card');
  const word = (id: string) =>
    page.locator(`[data-slot="hover-card-trigger"][data-id="${id}"]`);
  for (const id of ['preview', 'stoop', 'ferry', 'rack', 'passport']) {
    const trigger = word(id);
    await trigger.hover();
    await expect(trigger).toHaveAttribute('data-open', '');
    await expect(card).toHaveCSS('opacity', '1');
    const frames = await card.evaluateHandle((el) => ({
      result: new Promise<number[]>((resolve) => {
        const start = el.getBoundingClientRect();
        const distances: number[] = [];
        function sample() {
          if (!el.isConnected) return resolve(distances);
          const r = el.getBoundingClientRect();
          if (
            el.hasAttribute('data-ending-style') &&
            Number(getComputedStyle(el).opacity) > 0
          ) {
            distances.push(Math.hypot(r.x - start.x, r.y - start.y));
          }
          requestAnimationFrame(sample);
        }
        sample();
      }),
    }));
    await page.mouse.move(10, 10);
    const exit = await frames.evaluate(({ result }) => result);
    expect(exit.length).toBeGreaterThan(0);
    expect(Math.max(...exit)).toBeLessThan(10);
  }
});

test('reduced-motion previews follow keyboard focus and fade without moving', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const first = page.locator(
    '[data-slot="hover-card-trigger"][data-id="preview"]',
  );
  const next = page.locator('[data-id="before"]');
  const card = page.locator('.card');
  await page.keyboard.press('Tab');
  await first.focus();
  await expect(first).toHaveAttribute('data-open', '');
  await page.keyboard.press('Tab');
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('data-open', '');
  await expect(card).toHaveCSS('opacity', '1');
  await expect(card).toHaveCSS('transition-property', 'opacity');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(next).toBeFocused();
});

test('ticket links serve the matching card before JavaScript runs', async ({
  request,
}) => {
  const cards = new Set<string>();
  for (const show of shows) {
    const path = ticketPath(show);
    const html = await (await request.get(path)).text();
    const url = `https://mislavjc.com${path}`;
    const image = `/assets/cards${path}.jpg`;
    expect(html).toContain(`rel="canonical" href="${url}"`);
    expect(html).toContain(`property="og:url" content="${url}"`);
    for (const tag of ['property="og', 'name="twitter']) {
      expect(html).toContain(
        `${tag}:title" content="${show.artist} · Mislav Jovanic"`,
      );
      expect(html).toContain(
        `${tag}:image" content="https://mislavjc.com${image}"`,
      );
    }
    const jpeg = await request.get(image);
    expect(jpeg.headers()['content-type']).toContain('image/jpeg');
    cards.add((await jpeg.body()).toString('base64'));
  }
  expect(cards.size).toBe(shows.length);
  expect(await (await request.get('/passport')).text()).toContain(
    'property="og:image" content="https://mislavjc.com/og-image.jpg"',
  );
});

test('ticket Share copies only the current stable link and offers a manual fallback', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: () => {
        throw new DOMException('Cancel', 'AbortError');
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: (url: string) => {
          if (sessionStorage.copied) throw new Error('Denied');
          sessionStorage.copied = url;
        },
      },
    });
  });
  const cards: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/cards/')) cards.push(req.url());
  });
  await page.goto('/shows/royksopp-2025-08-05?mode=night#preview');
  const share = page.getByRole('button', { name: 'Share Röyksopp ticket' });
  await share.click();
  await expect(share).toHaveText('Copied');
  expect(await page.evaluate(() => sessionStorage.copied)).toBe(
    'https://mislavjc.com/shows/royksopp-2025-08-05',
  );
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const next = page.getByRole('button', { name: 'Share The Hellp ticket' });
  await expect(next).toHaveText('Share');
  const dialog = page.waitForEvent('dialog');
  const click = next.click();
  const prompt = await dialog;
  expect(prompt.defaultValue()).toBe(
    'https://mislavjc.com/shows/the-hellp-2025-08-03',
  );
  await prompt.dismiss();
  await click;
  expect(cards).toEqual([]);
});

test('local context loss stops monitor paints and leaves the poster', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'transferControlToOffscreen',
      {
        value: undefined,
      },
    );
  });
  await page.goto('/?screen=hic&mode=day');
  const canvas = page.locator('html.live canvas[layoutsubtree]');
  await expect(canvas).toBeVisible();
  const paints = await canvas.evaluateHandle((node: HTMLCanvasElement) => {
    const c = node as HTMLCanvasElement & { requestPaint(): void };
    const original = c.requestPaint.bind(c);
    const counter = { calls: 0 };
    c.requestPaint = () => {
      counter.calls++;
      original();
    };
    c.querySelector('.scr')!.dispatchEvent(new Event('animationstart'));
    c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
    return counter;
  });
  await expect(page.locator('html.broken #poster')).toBeVisible();
  await expect(page.locator('#c')).toHaveCount(0);
  expect(
    await paints.evaluate(async (counter) => {
      const before = counter.calls;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return counter.calls - before;
    }),
  ).toBe(0);
});

test('Project tabs move focus separately from selection and keep visited frames', async ({
  page,
}) => {
  await page.goto('/doseg?screen=css3d&mode=day');
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(9);
  expect(await tabs.evaluateAll((nodes) => nodes.map((tab) => tab.id))).toEqual(
    SITES.map((id) => `project-tab-${id}`),
  );
  expect(
    await page
      .locator('#top a[data-place]')
      .evaluateAll((nodes) =>
        nodes.slice(0, 9).map((node) => node.getAttribute('href')),
      ),
  ).toEqual(SITES.map((id) => `/${id}`));
  const doseg = tabs.nth(4);
  const frame = page.locator('iframe[src="/__site/doseg/"]');
  await expect(frame).toBeVisible();
  const doc = await frame.contentFrame().getByText('Doseg').elementHandle();
  await doc.evaluate(() => history.replaceState(null, '', '/map'));
  await expect(page.getByText('doseg.hr/map')).toBeVisible();
  await doseg.focus();
  await page.keyboard.press('Home');
  await expect(tabs.first()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs.last()).toBeFocused();
  await expect(doseg).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/constellator\?/);
  await expect(frame).toBeHidden();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/stoop\?/);
  await expect(
    page.frameLocator('iframe[title="stoop"]').getByRole('heading'),
  ).toHaveText('stoop');
  await tabs.nth(1).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/\/ferry\?/);
  await expect(
    page.frameLocator('iframe[title^="Ferry"]').getByRole('heading'),
  ).toHaveText('Ferry');
  await tabs.nth(2).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/\/rack\?/);
  await expect(
    page.frameLocator('iframe[title="Rack"]').getByRole('heading'),
  ).toHaveText('Rack');
  await tabs.nth(3).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page).toHaveURL(/\/doseg\?/);
  await expect(frame).toBeVisible();
  expect(await doc.evaluate((node) => node.isConnected)).toBe(true);
  await expect(page.getByText('doseg.hr/map')).toBeVisible();
});

test('Ferry links to its real site if the review Worker lacks the new proxy route', async ({
  page,
}) => {
  await page.route('**/__site/ferry/', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'text/plain',
      body: 'Not found',
    }),
  );
  await page.goto('/ferry?screen=css3d&reduced');
  const link = page.getByRole('link', { name: 'Ferry website' });
  await expect(link).toHaveAttribute('href', 'https://ferry.mislavjc.com');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link.locator('img')).toBeVisible();
  await expect(page.locator('#project-tab-ferry')).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('Photography stays interactive inside HTML-in-canvas', async ({
  page,
}) => {
  await page.goto('/?screen=hic&mode=day');
  await expect(page.locator('html.live canvas[layoutsubtree]')).toBeVisible();
  await page.locator('[data-pid="monitor"]').click();
  await expect(page).toHaveURL(/\/photography/);
  await openPhoto(page, false);
  await page.keyboard.press('Escape');
  await expect(page.locator('html.live [data-at="desk"]')).toBeVisible();
});

for (const screen of ['css3d', 'hic']) {
  test(`Safari search and reload stay inside the monitor (${screen})`, async ({
    page,
  }) => {
    const paths: string[] = [];
    await page.route('**/__site/doseg/map*', (route) => {
      paths.push(route.request().url());
      if (paths.length === 2)
        return route.fulfill({ status: 503, body: 'Unavailable' });
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>history.replaceState(null,'','/map?stop=2#south')</script><p>Map loaded</p>`,
      });
    });
    await page.addInitScript(() => {
      window.open = (url, target, features) => {
        Object.assign(window, { opened: [String(url), target, features] });
        return null;
      };
    });
    await page.goto(`/constellator?screen=${screen}&mode=day&reduced`);
    const address = page.getByRole('combobox', {
      name: 'Search projects or enter an address',
    });
    const reload = page.getByRole('button', { name: 'Reload this page' });
    const opened = () =>
      page.evaluate(() => (window as Window & { opened?: string[] }).opened);
    await expect(address).toBeVisible();
    const historyLength = await page.evaluate(() => history.length);
    await page
      .getByRole('button', { name: 'Search projects or the web' })
      .click();
    await expect(address).toBeFocused();
    await page.keyboard.type('rstfp');
    await expect(address).toHaveValue('rstfp');
    await page.keyboard.press('Escape');
    await expect(address).toHaveValue('mislavjc.com/constellator');
    await expect(page).toHaveURL(/\/constellator\?/);
    await address.click();
    await page.keyboard.type('doseg.hr');
    await expect(address).toHaveValue('doseg.hr');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/doseg\?/);
    const map = page.frameLocator('iframe[title^="Doseg"]');
    await map
      .getByText('Doseg')
      .evaluate(() => history.replaceState(null, '', '/map?stop=2#south'));
    await expect(address).toHaveValue('doseg.hr/map?stop=2#south');
    await reload.click();
    await expect(map.getByText('Map loaded')).toBeVisible();
    expect(paths).toHaveLength(1);
    expect(paths[0]).toContain('/__site/doseg/map?stop=2');
    await expect(address).toHaveValue('doseg.hr/map?stop=2#south');
    await reload.focus();
    await page.keyboard.press('Meta+r');
    await expect(
      page.getByText('Couldn’t load the live page.', { exact: false }),
    ).toBeVisible();
    await reload.click();
    await expect(map.getByText('Map loaded')).toBeVisible();
    expect(paths).toHaveLength(3);
    await reload.focus();
    await page.keyboard.press('Meta+l');
    await expect(address).toBeFocused();
    await address.fill('Zagreb & museums?');
    expect(await opened()).toBeUndefined();
    await page.keyboard.press('Enter');
    expect(await opened()).toEqual([
      'https://www.google.com/search?q=Zagreb%20%26%20museums%3F',
      '_blank',
      'noopener,noreferrer',
    ]);
    await expect(page).toHaveURL(/\/doseg\?/);
    expect(await page.evaluate(() => history.length)).toBe(historyLength);
    await address.fill('ferry.mislavjc.com');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/ferry\?/);
    const ferry = page.frameLocator('iframe[title^="Ferry"]');
    await ferry
      .getByRole('link', { name: 'Changelog' })
      .evaluate((link) => (link as HTMLAnchorElement).click());
    await expect(address).toHaveValue('ferry.mislavjc.com/changelog');
    await reload.click();
    await expect(page.locator('iframe[title^="Ferry"]')).toHaveAttribute(
      'src',
      '/__site/ferry/changelog',
    );
    await expect(ferry.getByRole('heading')).toHaveText('Changelog');
    await address.fill('constell');
    await page.getByRole('option', { name: /Constellator/ }).click();
    await expect(page).toHaveURL(/\/constellator\?/);
    await page.keyboard.press('Escape');
    await expect(page.locator('html.live [data-at="desk"]')).toBeVisible();
  });
}
