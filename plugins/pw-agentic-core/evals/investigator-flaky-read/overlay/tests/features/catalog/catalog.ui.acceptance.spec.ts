// spec: specs/features/catalog.md
// seed: tests/seed.spec.ts
import { expect, test } from '@playwright/test';
import { CATALOGUE } from '../../support/catalogue';

test.describe('Catalogue', { tag: ['@catalog', '@ui'] }, () => {
  test(
    'shopper should see every product when opening the catalogue',
    { tag: ['@smoke', '@acceptance'] },
    async ({ page }) => {
      await test.step('When a shopper opens the catalogue', async () => {
        await page.goto('/');
      });
      await test.step('Then every product in the range is listed', async () => {
        await expect(page.getByTestId('product-card')).toHaveCount(CATALOGUE.productCount);
      });
    },
  );

  test('shopper should see the sale price when a product is discounted', { tag: ['@acceptance'] }, async ({ page }) => {
    const boots = page.getByRole('listitem').filter({ hasText: CATALOGUE.boots.name });
    await test.step('When a shopper opens the catalogue', async () => {
      await page.goto('/');
    });
    await test.step('Then the boots show their sale price', async () => {
      const price = await boots.getByTestId('product-price').textContent({ timeout: 250 });
      expect(price).toBe(CATALOGUE.boots.salePrice);
    });
  });
});
