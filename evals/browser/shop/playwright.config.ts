import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 4317);
// This machine's browser. An eval run has its own home folder, so the default lookup finds none.
const { executablePath } = JSON.parse(readFileSync('.kit-tools/browser.json', 'utf8'));

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', launchOptions: { executablePath } },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Starts the shop for every run. Nothing else has to be running.
  webServer: {
    command: 'node server.mjs',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: true,
  },
});
