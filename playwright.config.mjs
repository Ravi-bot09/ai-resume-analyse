import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.mjs',
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: 'http://127.0.0.1:5196',
    channel: process.env.CHROME_CHANNEL || 'chrome',
    reducedMotion: 'reduce',
  },
  reporter: 'list',
});
