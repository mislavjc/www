import { defineConfig } from '@playwright/test';

const phone = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
};
const chromium = {
  browserName: 'chromium' as const,
  channel: 'chromium',
  launchOptions: { args: ['--enable-unsafe-swiftshader'] },
};
const baseURL = 'http://127.0.0.1:5301';

export default defineConfig({
  workers: 1,
  outputDir: '../../test-results',
  timeout: 120_000,
  expect: { timeout: 25_000 },
  use: { baseURL, screenshot: 'only-on-failure', actionTimeout: 20_000 },
  webServer: {
    command: 'bun run preview --host 127.0.0.1 --port 5301',
    cwd: '../..',
    url: baseURL,
  },
  projects: [
    {
      name: 'Chromium phone',
      testMatch: 'phone.spec.ts',
      use: { ...chromium, ...phone },
    },
    {
      name: 'WebKit phone',
      testMatch: 'phone.spec.ts',
      use: { browserName: 'webkit', ...phone },
    },
    {
      name: 'Desktop',
      testMatch: ['desktop.spec.ts', 'tactile.spec.ts'],
      use: chromium,
    },
  ],
});
