import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
export default defineConfig({
  testDir: '.',
  use: {
    baseURL: 'http://127.0.0.1:8767',
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
  },
  webServer: {
    cwd: repo,
    command: 'python3 -m http.server 8767 --bind 127.0.0.1',
    url: 'http://127.0.0.1:8767/dashboards/ecommerce.html',
    reuseExistingServer: false,
  },
});
