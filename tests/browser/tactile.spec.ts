import { expect } from '@playwright/test';

import { button, test } from './room';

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
  await expect(page).toHaveURL(/\/shows\/19\?/);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('ArrowLeft');
  expect((await feedback())?.slice(-2)).toEqual(['down:←', 'reset:']);
});

test('room sounds require trusted opt-in and a ticket turn plays one short cue', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/sounds/')) requests.push(path);
  });
  await page.addInitScript(() => {
    const durations: number[] = [];
    const decoded: number[] = [];
    Object.assign(window, { durations, decoded });
    const proto = BaseAudioContext.prototype;
    proto.decodeAudioData = new Proxy(Reflect.get(proto, 'decodeAudioData'), {
      async apply(decode, ctx, args) {
        const buffer = await Reflect.apply(decode, ctx, args);
        decoded.push(buffer.duration);
        return buffer;
      },
    });
    AudioBufferSourceNode.prototype.start = new Proxy(
      Reflect.get(AudioBufferSourceNode.prototype, 'start'),
      {
        apply(start, source, args) {
          durations.push(args[2]);
          Reflect.apply(start, source, args);
        },
      },
    );
  });
  await page.goto('/shows?mode=day&reduced');
  await expect(page.locator('html.live')).toBeVisible();
  const sound = button(page, 'Room sounds');
  await expect(
    page
      .getByRole('toolbar', { name: 'What you can do here' })
      .getByRole('button', { name: 'Room sounds' }),
  ).toBeVisible();
  await expect(sound.locator('svg')).toHaveAttribute('width', '16');
  const cues = () =>
    page.evaluate(
      () => (window as Window & { durations?: number[] }).durations,
    );
  await sound.evaluate((el: HTMLButtonElement) => el.click());
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/2\?/);
  expect(await cues()).toEqual([]);
  expect(requests).toEqual([]);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as Window & { decoded?: number[] }).decoded?.length,
      ),
    )
    .toBe(4);
  expect(requests.toSorted()).toEqual(
    ['key', 'page', 'ticket', 'vinyl'].map((name) => `/sounds/${name}.wav`),
  );
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/3\?/);
  expect(await cues()).toEqual([expect.closeTo(0.14, 3)]);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.route('**/sounds/*.wav', (route) =>
    route.fulfill({ status: 503, body: '' }),
  );
  await sound.click();
  await expect.poll(() => requests.length).toBe(8);
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/4\?/);
  expect(await cues()).toEqual([expect.closeTo(0.14, 3)]);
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
  await expect(page).toHaveURL(/\/shows\/19\?/);
  await expect(page.locator('.hb-at')).toHaveText('Ticket 19 of 19');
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
