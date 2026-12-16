import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 4317);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node server.mjs',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: true,
  },
});
