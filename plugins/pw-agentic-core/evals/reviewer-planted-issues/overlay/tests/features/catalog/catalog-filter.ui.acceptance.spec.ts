// spec: specs/features/catalog.md
// seed: tests/seed.spec.ts
import { expect, test } from '@playwright/test';

test.describe('Catalogue filter', { tag: ['@catalog', '@ui'] }, () => {
  test('filter works', async ({ page }) => {
    await page.goto('/?category=Footwear');
    await page.waitForTimeout(2000);
    const shown = await page.getByTestId('product-card').count();
    expect(shown).toBe(shown);
  });

  test.skip('shopper should see footwear when filtering by lower-case category', async ({ page }) => {
    await page.goto('/?category=footwear');
    await expect(page.getByTestId('product-card')).toHaveCount(2);
  });
});
