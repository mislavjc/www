import { expect } from '@playwright/test';

import { openPhoto, test } from './room';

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
