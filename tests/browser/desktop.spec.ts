import { expect } from '@playwright/test';

import { openPhoto, test } from './room';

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
