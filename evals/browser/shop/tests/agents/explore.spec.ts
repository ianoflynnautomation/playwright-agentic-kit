import { expect, test } from '@playwright/test';

/**
 * Opens the seeded page and pauses, so an agent can attach with `--debug=cli`.
 * `PW_EXPLORE_PATH` picks the route. It would hang a normal run, so it needs `PW_AGENT_SEED`.
 */
test.skip(!process.env.PW_AGENT_SEED, 'Only for agent sessions: set PW_AGENT_SEED=true');

test('explore', async ({ page }) => {
  test.setTimeout(0);
  await page.goto(process.env.PW_EXPLORE_PATH ?? '/');
  await expect(page.getByRole('main')).toBeVisible();
  await page.pause();
});
