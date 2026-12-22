import type { Page } from '@playwright/test';

/** Applies PW_MUTANT to the product list. See the kit's mutation fixture contract. */
export async function installResponseMutation(page: Page, mutant = process.env.PW_MUTANT) {
  let applied = 0;
  if (!mutant || mutant === 'observe') return () => ({ applied, observed: {} });
  const [, operator, field] = mutant.split(':');
  await page.route('**/api/products*', async route => {
    const response = await route.fetch();
    const body = await response.json();
    if (operator === 'drop-first') body.items.shift();
    if (operator === 'drop-last') body.items.pop();
    if (operator === 'empty') body.items = [];
    if (operator === 'reverse') body.items.reverse();
    if (operator === 'mangle') for (const item of body.items) item[field] = typeof item[field] === 'number' ? item[field] + 1 : `${item[field]}⁂`;
    applied += 1;
    await route.fulfill({ response, json: body });
  });
  return () => ({ applied, observed: {} });
}
