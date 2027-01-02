---
name: playwright-typescript-standards
description: >-
  TypeScript and spec-file rules for Playwright: strict types and tsconfig, enforcement,
  what lives in a spec, page and component objects (the default), fixtures and
  mergeTests, locator strategy, web-first assertions and custom matchers, typed env and
  config. Use when writing or refactoring specs, page objects, fixtures or helpers.
metadata:
  author: ianoflynnautomation
---

# Playwright + TypeScript coding standards

General rules for any Playwright TypeScript suite. The repository's own docs and local
skills (`AGENTS.md`, `CLAUDE.md`, its tsconfig and tooling) win where they are more
specific. Rules here name behaviours, not tools: enforce them with whatever linter,
formatter or hooks the repository already uses. Read them first.

## Critical rules

1. **Strict TypeScript, and type-checked.** `strict: true`, plus
   `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` where the codebase allows.
   No `any`: use `unknown` and narrow it. Playwright does **not** type-check when it runs
   tests, so the repository's type-check (for example `tsc --noEmit`) runs separately, in
   CI and before you finish.
2. **No floating promises.** Every Playwright call is `await`ed. If the repository has a
   linter, it enforces this.
3. **Web-first assertions only.** `await expect(locator).toBeVisible()`, never
   `expect(await locator.isVisible()).toBe(true)`. No `waitForTimeout`, no polling loops.
4. **Specs import `test` and `expect` from the suite's fixtures module**, never from
   `@playwright/test`. Otherwise custom fixtures and matchers are missing at runtime.
5. **Specs never hold raw selectors.** Locators live in the suite's UI abstraction:
   page objects by default (provided by fixtures, never constructed in a spec), or the
   pattern the suite uses instead (screenplay tasks, component helpers, app actions).
6. **Data is typed records, not loose strings.** Inputs are interfaces built by
   factories and passed as one object. Factories, unique values, seeded records and
   cleanup are covered by the `test-data` skill.

## Spec files: what lives where

| Belongs in the spec | Moves out of the spec |
| --- | --- |
| `test.describe` / `test` blocks, titles, tags | Page and component objects |
| `test.step` phases of the scenario | Locators and selector strings (page objects) |
| Calls to fixtures, page objects, API clients | Data factories and fake-data generation |
| The specific values that make this scenario distinct | Seeded constants shared by several specs |
| File-scoped `test.use({...})` overrides | Route mocks and mock bodies |
| Small, file-local constants that name test intent | Assertion helpers and custom matchers used by more than one spec |
| | Environment config, URLs, credentials (config + env) |
| | Expected-value mappers that *reshape* seeded records (never *compute* what the app computes) |

Rules of thumb:

- **Used twice → extract it.** A helper copied into a second spec moves to the feature
  folder; used by a second feature, it moves to a shared support module.
- **Never export from a spec file**, and never import one spec from another. Spec files
  are leaves; Playwright may load them in any order and on any worker.
- **No top-level side effects** in spec files (network calls, file writes, seeding a random generator).
  Module code runs once per worker at collection time, not per test.
- **File-local constants are fine** when they name intent
  (`const otherCategoryProduct = SEEDED_PRODUCT_RAIN_JACKET;`).
- **Expected values come from the same source of truth as the inputs.** A mapper from
  the seeded record may apply the *spec's* rendering rule (format, label, link shape),
  never the app's calculation. If the spec says "price per day" and the app multiplies
  by the number of days, a mapper that also multiplies hides the bug. See the
  independent-oracle rule in `test-design`.

For a suggested folder layout, read `references/tooling.md`.

## DAMP specs: readable without opening helpers

```ts
// Too DRY: the scenario is hidden in a helper; a failure says nothing.
test('search works', async ({ page }) => {
  await runSearchScenario(page, 'products', 'partial');
});

// Too WET: mechanics leak into the spec.
test('visitor should find a product by part of its name', async ({ page }) => {
  await page.goto('/products');
  await page.getByTestId('search-input').fill('Trail');
  await expect(page.getByTestId('products-list-item')).toHaveCount(1);
});

// DAMP: the scenario is visible; the mechanics are not.
test('visitor should find a product by part of its name', async ({ productsPage }) => {
  await test.step('When a visitor opens Products', () => productsPage.goTo());
  await test.step(`And the visitor searches for "${partialName}"`, () => productsPage.searchFor(partialName));
  await test.step('Then only that product is listed', async () => {
    await productsPage.expectResultCount(1);
    await productsPage.expectCardData(expectedCard);
  });
});
```

Don't create "scenario helpers" that run a whole test (`runSearchScenario`,
`doCheckoutFlow`). Extract steps, not stories. Word `test.step` titles as the suite's
scenario-style skill says.

## Function inputs: objects over positional strings

```ts
// Avoid: easy to swap, unreadable at the call site
await checkout.fillAddress('1 Main St', 'Springfield', '12345', 'US');
// Prefer
await checkout.fillAddress(buildAddress({ country: 'US' }));
```

- More than one parameter of the same primitive type → an object. One obvious argument
  (`searchFor(term)`, `openOrder(id)`) may stay positional.
- No positional boolean flags (`login(user, true)`). Use an options object or two
  intent-named methods.
- Accept the domain type, not its fields: `expectCardShows(customer)`.
- Closed sets are literal unions or `as const` objects (`Role`, `OrderStatus`), not
  `string`. Prefer `as const` objects to TS `enum`, and `satisfies Record<Union, V>` for
  exhaustive maps. More patterns: `references/typescript-patterns.md`.

## Page and component objects

Page objects are the default. A suite that uses another abstraction keeps the same goal:
specs read as behaviour, and locators live in one place.

- One class per page; a **component object** takes a root `Locator` and scopes
  everything to it. Compose shared regions (header, modal, table row) as component
  objects. Use a base class only for genuinely shared behaviour.
- Constructors only assign locators: no navigation, no assertions, nothing async.
- Locators are `readonly` properties, defined once.
- Methods describe **user intent** (`searchFor`, `addToBasket`), not mechanics
  (`clickButton3`).
- Action methods don't assert. Assertion methods start with `expect` and use web-first
  `expect` calls.
- Navigate with relative paths (`page.goto('/basket')`) so `baseURL` decides the host.
- Return typed records (`readCard(): Promise<ProductCard>`), not tuples of strings.
- Repeated strings and test ids live in a `*.constants.ts` file as `as const` objects.

```ts
export class BasketPage {
  readonly items: Locator;
  readonly checkoutButton: Locator;

  constructor(private readonly page: Page) {
    this.items = page.getByRole('list', { name: 'Basket items' }).getByRole('listitem');
    this.checkoutButton = page.getByRole('button', { name: 'Checkout', exact: true });
  }

  async goTo(): Promise<void> {
    await this.page.goto('/basket');
  }

  item(name: string): BasketItem { // component object on a root Locator
    return new BasketItem(this.items.filter({ hasText: name }));
  }

  async expectItemCount(count: number): Promise<void> {
    await expect(this.items).toHaveCount(count);
  }
}
```

A component object example (`BasketItem`) is in `references/typescript-patterns.md`.

## Locators

Priority: `getByRole` (with `name`) → `getByLabel` / `getByPlaceholder` / `getByText` →
`getByTestId` → CSS as a last resort. Never XPath, never generated class names.

- **Names match as case-insensitive substrings by default.** `{ name: 'Save' }` also
  matches "Save draft". Add `exact: true` when a shorter name could collide.
- **Fix a strict-mode violation by scoping**, not with `.first()` / `.nth()`: a
  container (`card.getByRole(...)`), `filter({ hasText })`, `filter({ has })` or
  `filter({ visible: true })`. Use `nth()` only when order is the behaviour.
- `locator.or()` for "either of two valid states"; `locator.and()` to combine conditions
  on one element.
- iframes: `page.locator('iframe[title="Payment"]').contentFrame()`, or `frameLocator`.
  Shadow DOM is pierced by default (XPath doesn't pierce it).
- If the app uses a test id attribute other than `data-testid`, set `testIdAttribute` in
  config rather than writing CSS.
- Don't use element handles (`$`, `$$`, `elementHandle`); locators re-resolve.

## Fixtures

- Extend `test` with typed fixtures for page objects, API clients, data and mocks.
  Specs request what they need by name.
- Test and worker fixtures are typed separately:
  `base.extend<TestFixtures, WorkerFixtures>`.
- Each feature keeps its fixtures next to its specs. One shared module combines them
  with `mergeTests` (and `mergeExpects` for custom matchers), and every spec imports
  from it.
- Setup that must always run (tracing headers, a consent cookie) is an
  `{ auto: true }` fixture.
- Configurable behaviour is an **option** fixture (`[default, { option: true }]`),
  typed in `defineConfig<TestOptions>` and overridden per project or file with
  `test.use`.
- Fixtures that create data clean up after `use()`, and cleanup never fails the test.
  See `test-data`.

```ts
// tests/basket/fixtures.ts
import { test as base } from '@playwright/test'; // fixture modules may; specs may not

export const test = base.extend<{ basketPage: BasketPage }>({
  basketPage: async ({ page }, use) => use(new BasketPage(page)),
});

// tests/fixtures.ts: the only module specs import from
import { mergeExpects, mergeTests } from '@playwright/test';
import { test as basketTest } from './basket/fixtures';
import { test as checkoutTest } from './checkout/fixtures';
import { moneyExpect } from '../src/support/matchers/money';
import { a11yExpect } from '../src/support/matchers/a11y';

export const test = mergeTests(basketTest, checkoutTest);
export const expect = mergeExpects(moneyExpect, a11yExpect);
```

## Assertions

- Auto-retrying matchers: `toBeVisible`, `toHaveText`, `toHaveValue`, `toHaveCount`,
  `toHaveURL`, `toBeEnabled`, `toHaveAttribute`, `toMatchAriaSnapshot`. For API
  responses: `await expect(response).toBeOK()`, which prints the body when it fails.
- `expect.soft` to report several independent mismatches in one run; follow with a hard
  assertion when later steps depend on it.
- `expect.poll` / `toPass` only for non-DOM conditions (an API reaching a state), with
  an explicit timeout.
- A message where the subject isn't obvious: `expect(row, 'cancelled order row').toBeVisible()`.
- A check shared by several specs is a **custom matcher** (`expect.extend`), typed and
  retrying, or an `expect…` method on a page object. Example in
  `references/typescript-patterns.md`.
- Validate API responses against a schema (for example Zod) once, in the client. Then
  assert business values in the test. Never `as`-cast a response body.

## Structure and readability

- Group with `test.describe`; tag with `{ tag: ['@smoke'] }` (tags start with `@`), not
  in titles.
- Wrap each phase of the scenario in `test.step`. Inside page-object and helper methods,
  use `test.step(title, body, { box: true })` so an error points at the spec line that
  called it.
- Data-driven tests: iterate a typed `readonly` table at module level, with the case in
  the title. Titles must be unique.

  ```ts
  const invalidEmails = [
    { label: 'missing @', value: 'user.example.com' },
    { label: 'missing domain', value: 'user@' },
  ] as const satisfies readonly { label: string; value: string }[];

  for (const { label, value } of invalidEmails) {
    test(`visitor should see an email error when the email is ${label}`, async ({ signUpPage }) => {
      await signUpPage.register(buildCustomer({ email: value }));
      await signUpPage.expectEmailError();
    });
  }
  ```

- `import type` for type-only imports; path aliases instead of deep relative paths.

## Gotchas

- **Playwright runs code that doesn't type-check.** It strips types without checking
  them. A green run proves nothing about types; run the repository's type-check.
- **Importing `test` from `@playwright/test` in a spec** compiles, then fails with
  "fixture not found" or a missing matcher. Block it with the linter's restricted-imports
  rule, if the repository has one.
- **Start event waits before the action.** Create the promise first, then click, then
  await it:
  ```ts
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const file = await download;
  ```
  The same applies to `popup`, `dialog` (register `page.once('dialog', ...)` first) and
  `waitForResponse`.
- **`process.env.X` is `string | undefined`.** Parse the environment once in a typed
  module (fail fast on missing values), and import that. No `!`.
- **`Promise.all` over UI actions on one page** makes their order undefined. Use it only
  for independent API setup.
- **The `request` fixture is test-scoped.** A worker fixture uses
  `playwright.request.newContext()`. See `test-data`.
- **A plain `Record<string, V>` for known keys** hides typos, and indexing returns `V`,
  not `V | undefined`. Use a union key, or a `Map` for runtime keys.

The behaviours worth enforcing with tooling, and a tsconfig baseline: `references/tooling.md`.

## Naming

| Thing | Convention | Example |
| --- | --- | --- |
| Page / component object | `PascalCase` + `Page` / role noun | `CheckoutPage`, `CartDrawer`, `BasketItem` |
| Fixture | `camelCase` noun | `checkoutPage`, `adminUser` |
| Factory | `build<Entity>` | `buildCustomer` |
| Persisting helper | `create<Entity>Via<Channel>` | `createOrderViaApi` |
| Assertion method | `expect<Outcome>` | `expectOrderConfirmed` |
| Custom matcher | `toHave<Thing>` / `toBe<State>` | `toHaveMoney` |
| Constant object | `PascalCase` or `SCREAMING_SNAKE` | `OrderStatus`, `NAV_LINKS` |
| Seeded data | `SEEDED_<ENTITY>_<NAME>` | `SEEDED_CUSTOMER_JANE` |

## Procedure: before you finish

1. Run the repository's type-check command (its package scripts or docs name it; without
   one, `tsc --noEmit`). Zero errors.
2. Run the repository's lint and format checks, if it has them, on the changed files.
   Fix what they report; don't disable a rule to pass.
3. Run the changed spec. Stability and "can it fail" checks are in `test-design`.

## Anti-patterns checklist

- `page.waitForTimeout(...)` or `setTimeout` waits.
- `expect(await locator.textContent()).toBe(...)`: non-retrying.
- Selectors or `page.locator(...)` written directly in specs.
- `test` or `expect` imported from `@playwright/test` in a spec.
- `.first()` / `.nth()` to silence a strict-mode violation.
- `any`, non-null `!`, or `as` casts on response bodies.
- Several string parameters in a row; positional boolean flags.
- Navigation or assertions in a page-object constructor.
- Exporting from a spec, or side effects at a spec's top level.
- `Record<string, T>` for a known key set; TS `enum` where an `as const` object works.
