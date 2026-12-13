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
  await page.addInitScript(() => {
    const durations: number[] = [];
    Object.assign(window, { durations });
    AudioBufferSourceNode.prototype.start = new Proxy(
      Reflect.get(AudioBufferSourceNode.prototype, 'start'),
      {
        apply(start, source, args) {
          durations.push(source.buffer.duration);
          Reflect.apply(start, source, args);
        },
      },
    );
  });
  await page.goto('/shows?mode=day&reduced');
  await expect(page.locator('html.live')).toBeVisible();
  const sound = button(page, 'Room sounds');
  const cues = () =>
    page.evaluate(
      () => (window as Window & { durations?: number[] }).durations,
    );
  await sound.evaluate((el: HTMLButtonElement) => el.click());
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/2\?/);
  expect(await cues()).toEqual([]);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/shows\/3\?/);
  expect(await cues()).toEqual([0.34]);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});
