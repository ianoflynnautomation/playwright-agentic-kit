import { test as base } from '@playwright/test';

type Report = { applied: number; observed: Record<string, string[]> };

/** The kit's mutation fixture contract: applies PW_MUTANT to the product list and reports it. */
export const test = base.extend<{ responseMutation: void }>({
  responseMutation: [
    async ({ page }, use, testInfo) => {
      const mutant = process.env.PW_MUTANT;
      if (!mutant) return use();
      const report: Report = { applied: 0, observed: {} };
      const [, operator, field] = mutant.split(':');
      await page.route('**/api/products*', async route => {
        const response = await route.fetch();
        const body = await response.json();
        const before = JSON.stringify(body);
        if (mutant === 'observe') report.observed.products = Object.keys(body.items[0]).filter(key => key !== 'id');
        else body.items = mutate(body.items, operator, field);
        if (JSON.stringify(body) !== before) report.applied += 1;
        await route.fulfill({ response, json: body });
      });
      await use();
      testInfo.annotations.push({ type: 'mutation', description: JSON.stringify(report) });
    },
    { auto: true },
  ],
});
export { expect } from '@playwright/test';

type Item = Record<string, string | number>;
function mutate(items: Item[], operator = '', field = ''): Item[] {
  if (operator === 'drop-first') return items.slice(1);
  if (operator === 'drop-last') return items.slice(0, -1);
  if (operator === 'duplicate-first') return [items[0], ...items];
  if (operator === 'reverse') return [...items].reverse();
  if (operator === 'empty') return [];
  if (operator === 'rotate')
    return items.map((item, i) => ({ ...item, [field]: items[(i + 1) % items.length][field] }));
  if (operator === 'mangle') {
    return items.map(item => ({
      ...item,
      [field]: typeof item[field] === 'number' ? (item[field] as number) + 1 : `${item[field]}⁂`,
    }));
  }
  return items;
}
