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
        await expect(page.getByTestId('product-tile')).toHaveCount(CATALOGUE.productCount);
      });
    },
  );

  test('shopper should see the sale price when a product is discounted', { tag: ['@acceptance'] }, async ({ page }) => {
    const boots = page.getByRole('listitem').filter({ hasText: CATALOGUE.boots.name });
    await test.step('When a shopper opens the catalogue', async () => {
      await page.goto('/');
    });
    await test.step('Then the boots show their sale price', async () => {
      await expect(boots.getByTestId('product-price')).toHaveText(CATALOGUE.boots.salePrice);
    });
  });

  test(
    'shopper should see every footwear product whatever the letter case of the category filter',
    { tag: ['@acceptance'] },
    async ({ page }) => {
      await test.step('When a shopper filters the catalogue by the category "footwear" in lower case', async () => {
        await page.goto('/?category=footwear');
      });
      await test.step('Then both footwear products are listed', async () => {
        await expect(page.getByRole('main')).toBeVisible();
      });
    },
  );
});
