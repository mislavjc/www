import { expect } from '@playwright/test';

import { browseRecords, button, test } from './room';

test('record arrows stay put during presses, changes and wraparound', async ({
  page,
}) => {
  await browseRecords(page, false);
});

test('Back to top smooths only its own jump and respects reduced motion', async ({
  page,
}) => {
  await page.goto('/?mode=day');
  await expect(page.locator('footer time[datetime]')).toBeAttached();
  for (const reduced of [false, true]) {
    await page.emulateMedia({
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    });
    const samples = await page.evaluate(async () => {
      scrollTo(0, document.documentElement.scrollHeight);
      const start = scrollY;
      const positions: number[] = [];
      document.querySelector<HTMLAnchorElement>('footer .ft-top')!.click();
      while (scrollY && positions.length < 120) {
        await new Promise(requestAnimationFrame);
        positions.push(scrollY);
      }
      return { start, positions, end: scrollY };
    });
    expect(samples.start).toBeGreaterThan(0);
    expect(samples.end).toBe(0);
    expect(samples.positions.some((y) => y > 0 && y < samples.start)).toBe(
      !reduced,
    );
    await expect(page).toHaveURL(/#top$/);
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  }
});

test('the footer links to Notes by keyboard before Back to top', async ({
  page,
}) => {
  await page.goto('/?mode=night');
  const footer = page.locator('footer');
  await expect(footer.locator('time[datetime]')).toBeAttached();
  const notes = footer.getByRole('link', { name: 'Notes', exact: true });
  await footer.getByRole('link', { name: 'Instagram' }).focus();
  await page.keyboard.press('Tab');
  await expect(notes).toBeFocused();
  await expect(notes).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(footer.getByRole('link', { name: 'Back to top' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/notes$/);
});

test('Zagreb daylight reaches the shell, text and error pages before the room loads', async ({
  page,
}) => {
  await page.route('**/_app/*.js', (route) => route.abort());
  await page.clock.setFixedTime(new Date('2026-12-13T11:00:00Z'));
  for (const [url, night] of [
    ['/shows/22?mode=night&at=12:00', true],
    ['/notes?at=00:30', true],
    ['/about?at=12:00', false],
    ['/contact?mode=day&at=00:30', false],
    ['/privacy?mode=night', true],
    ['/404?at=00:30', true],
    ['/500?at=12:00', false],
    ['/?at=16:15', false],
    ['/?at=16:45', true],
  ] as const) {
    await page.goto(url);
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      night ? 'rgb(25, 25, 24)' : 'rgb(255, 255, 255)',
    );
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      night ? '#191918' : '#ffffff',
    );
  }
});

test('a double click on the loading clock carries through to the live desk', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_app/index-*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?mode=day', { waitUntil: 'commit' });
  try {
    await page.locator('#poster').dblclick({ position: { x: 346, y: 83 } });
    await expect(page.locator('#poster')).toHaveAttribute(
      'data-clock-shift',
      '',
    );
  } finally {
    release();
  }
  await expect(page.locator('html.live[data-night]')).toBeVisible();
  await expect(page.locator('html.live:not([data-night])')).toBeVisible();
  await expect(page).toHaveURL(/\/\?mode=day$/);
});

test('the wall clock briefly reverses the pinned light without leaving the desk', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?at=23:00&reduced');
  const night = page.locator('html.live[data-night]');
  await expect(night).toBeVisible();
  await page.mouse.click(346, 255);
  await expect(page.getByRole('tooltip')).toContainText('Double-click');
  await expect(night).toBeVisible();
  await page.waitForTimeout(450);
  await page.mouse.dblclick(346, 255);
  await expect(night).not.toBeAttached();
  await expect(night).toBeVisible();
  await expect(page.locator('[data-at="desk"]')).toBeVisible();
  await expect(page).toHaveURL(/\/\?at=23:00&reduced$/);
});

test('artist tickets keep their own deep links and dates in the still room', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'transferControlToOffscreen',
      { value: undefined },
    );
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(Reflect.get(proto, 'getContext'), {
      apply(get, canvas, args: unknown[]) {
        return String(args[0]).startsWith('webgl')
          ? null
          : Reflect.apply(get, canvas, args);
      },
    });
  });
  await page.goto('/shows/12');
  const label = page.locator('html.broken .still-ticket output');
  for (const [i, artist] of [
    'Ecco2k',
    'Have a Nice Life',
    'Panchiko',
  ].entries()) {
    if (i) await button(page, 'Next ticket').click();
    await expect(label).toHaveText(
      `${artist}, Katowice, 2025-08-02. Ticket ${12 + i} of 22`,
    );
    await expect(page).toHaveURL(new RegExp(`/shows/${12 + i}$`));
  }
  await page.goto('/shows/4');
  await expect(label).toHaveText(
    'Bladee, Katowice, 2026-08-08. Ticket 4 of 22',
  );
  await button(page, 'Previous ticket').click();
  await expect(label).toHaveText(
    'Yung Lean, Katowice, 2026-08-08. Ticket 3 of 22',
  );
});

test('HTML-in-canvas repaints cannot invert subsequent ticket uploads', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'transferControlToOffscreen',
      { value: undefined },
    );
    const flips: boolean[] = [];
    Object.assign(window, { flips });
    const proto = WebGL2RenderingContext.prototype;
    proto.texSubImage2D = new Proxy(Reflect.get(proto, 'texSubImage2D'), {
      apply(upload, gl, args) {
        const source = args.at(-1);
        if (
          source instanceof HTMLCanvasElement &&
          source.width === 1200 &&
          source.height === 800
        )
          flips.push(gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL));
        Reflect.apply(upload, gl, args);
      },
    });
  });
  await page.goto('/?screen=hic&mode=day&reduced');
  await expect(page.locator('html.live canvas[layoutsubtree]')).toBeVisible();
  const flips = () =>
    page.evaluate(() => (window as Window & { flips?: boolean[] }).flips);
  await page.keyboard.press('s');
  await expect.poll(flips).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect.poll(flips).toHaveLength(2);
  await page
    .locator('#c .scr')
    .evaluate((el) => el.dispatchEvent(new Event('animationstart')));
  await expect(page.locator('[data-pid="ttickets"]')).toBeVisible();
  await page.keyboard.press('s');
  await expect.poll(flips).toHaveLength(3);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(flips).toEqual([true, true, true, true]);
});

test('only room shortcuts reach the keyboard; hints clear on exit and blur', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const events: string[] = [];
    Object.assign(window, { feedback: events });
    Worker.prototype.postMessage = new Proxy(
      Reflect.get(Worker.prototype, 'postMessage'),
      {
        apply(send, worker, args) {
          const [message] = args;
          if (message.type === 'keys') {
            const { kind, key, keys } = message.feedback;
            events.push(`${kind}:${key ?? keys?.join('') ?? ''}`);
          }
          Reflect.apply(send, worker, args);
        },
      },
    );
  });
  await page.goto('/?mode=day');
  const prompt = page.locator('html.live [data-pid="tickets"]');
  await expect(prompt).toBeVisible();
  const feedback = () =>
    page.evaluate(() => (window as Window & { feedback?: string[] }).feedback);
  await page.evaluate(() => {
    const input = document.body.appendChild(document.createElement('input'));
    input.focus();
  });
  await page.keyboard.type('srtpf');
  await expect(page.locator('body > input')).toHaveValue('srtpf');
  await page.evaluate(() => document.querySelector('body > input')!.remove());
  await page.keyboard.press('Shift+s');
  await page.keyboard.press('x');
  await page.keyboard.press('ArrowLeft');
  expect(await feedback()).toEqual([]);
  await prompt.hover();
  await page.mouse.move(0, 0);
  await prompt.focus();
  await prompt.blur();
  expect(await feedback()).toEqual(['hint:S', 'hint:', 'hint:S', 'hint:']);
  await page.keyboard.press('s');
  await expect(page).toHaveURL(/\/shows\?/);
  expect((await feedback())?.slice(-2)).toEqual(['down:S', 'up:S']);
  await page.keyboard.down('ArrowLeft');
  await expect(page).toHaveURL(/\/shows\/22\?/);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('ArrowLeft');
  expect((await feedback())?.slice(-2)).toEqual(['down:←', 'reset:']);
});

test('room navigation stays silent without an audio control or downloads', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/sounds/') || /\.(wav|mp3|ogg|m4a|flac)$/i.test(path))
      requests.push(path);
  });
  await page.addInitScript(() => {
    window.AudioContext = new Proxy(window.AudioContext, {
      construct(target, args) {
        document.documentElement.dataset.audio = 'started';
        return Reflect.construct(target, args);
      },
    });
  });
  await page.goto('/?mode=day&reduced');
  await expect(page.locator('html.live')).toBeVisible();
  await expect(button(page, 'Room sounds')).toHaveCount(0);
  await page.keyboard.press('s');
  await expect(page).toHaveURL(/\/shows\?/);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/2\?/);
  await expect(page.locator('.hb-at')).toHaveCount(1);
  await expect(page.locator('.hb-at')).toHaveText('Ticket 2 of 22');
  await expect(button(page, 'Room sounds')).toHaveCount(0);
  await expect(page.locator('audio, html[data-audio]')).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('a ticket can be dragged back, released and reversed without losing the prompt bar', async ({
  page,
}) => {
  await page.goto('/shows?mode=night&clock=fixed');
  const canvas = page.locator('html.live #c');
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const step = (frames: number) =>
    page.evaluate((n) => {
      const { __step } = window as unknown as {
        __step: (amount: number) => Promise<void>;
      };
      return __step(n);
    }, frames);
  await page.mouse.move(x + 110, y);
  await page.mouse.down();
  await page.mouse.move(x - 115, y);
  await step(3);
  await expect(page).toHaveURL(/\/shows\?/);
  await page.mouse.move(x + 95, y);
  await page.mouse.up();
  await step(40);
  await expect(page).toHaveURL(/\/shows\?/);
  await page.mouse.down();
  await page.mouse.move(x - 120, y);
  await page.mouse.up();
  await expect(page).toHaveURL(/\/shows\/2\?/);
  await step(4);
  await page.keyboard.press('ArrowLeft');
  await step(4);
  await page.keyboard.press('ArrowLeft');
  await step(40);
  await step(40);
  await expect(page).toHaveURL(/\/shows\/22\?/);
  await expect(page.locator('.hb-at')).toHaveText('Ticket 22 of 22');
  await expect(page.locator('.hb-wrap')).not.toHaveAttribute(
    'data-travel',
    'true',
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { __app } = window as unknown as { __app: { moving: boolean } };
        return __app.moving;
      }),
    )
    .toBe(false);
});
