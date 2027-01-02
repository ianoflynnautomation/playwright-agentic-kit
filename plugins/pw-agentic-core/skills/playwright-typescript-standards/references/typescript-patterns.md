# TypeScript patterns for test code

Read this when choosing a data structure for test data or constants, modelling optional
fields, writing a component object, or writing a custom matcher.

## Choosing the right collection

| Need | Use | Example |
| --- | --- | --- |
| Ordered list of same-shaped items | `readonly T[]` | `const users: readonly User[] = [admin, guest]` |
| Fixed-length, positional pair/triple | tuple `readonly [A, B]` | `type Range = readonly [min: number, max: number]` |
| Closed set of named constants | `as const` object + derived union | `const Role = { Admin: 'admin', Guest: 'guest' } as const` |
| Lookup keyed by a known, finite union | `Record<K, V>` with `satisfies` | `const LABELS = {...} satisfies Record<Role, string>` |
| Lookup keyed by runtime values | `Map<K, V>` | `new Map<string, Order>()` built while the test runs |
| Uniqueness / membership | `Set<T>` | `new Set(names).size === names.length` |
| Data-driven cases | `readonly Case[]` of records | `[{ label, value }] as const satisfies readonly Case[]` |
| One entity's fields | `interface` / `type` | `interface Address { street: string; city: string }` |

## `as const` objects instead of `enum`

They are plain JavaScript, and give both a value and a union type:

```ts
export const OrderStatus = {
  Pending: 'Pending',
  Shipped: 'Shipped',
  Cancelled: 'Cancelled',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
```

## Exhaustive maps with `satisfies`

Adding a union member is a compile error until every map handles it:

```ts
const STATUS_BADGE = {
  Pending: 'Awaiting dispatch',
  Shipped: 'On its way',
  Cancelled: 'Cancelled',
} as const satisfies Record<OrderStatus, string>;
```

- A `Map` is for keys that arrive at runtime, or when insertion order matters. Don't use
  one for static configuration.
- A `Set` is for "have I seen this?" and de-duplication, instead of `includes` in a loop.
- Mark shared test data `readonly` / `as const` so one test cannot change another's
  input. Use `structuredClone` when a test needs a modified copy.

## Optional fields with `exactOptionalPropertyTypes`

Build optional fields conditionally instead of passing `undefined`:

```ts
const payload: NewCustomer = {
  name: input.name,
  ...(input.phone ? { phone: input.phone } : {}),
};
```

## Branded ids

Use a brand when two id types are easy to swap:

```ts
type OrderId = string & { readonly __brand: 'OrderId' };
type CustomerId = string & { readonly __brand: 'CustomerId' };
```

## Typed environment

```ts
// src/support/env.ts
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  baseUrl: required('BASE_URL'),
  apiUrl: required('API_URL'),
  adminToken: process.env.ADMIN_API_TOKEN, // optional: string | undefined
} as const;
```

The throw runs once, at load time, in support code. It is not logic in a test.

## Custom matcher

A check several specs share, retrying like a built-in matcher:

```ts
// src/support/matchers/money.ts
import { expect as baseExpect, type Locator } from '@playwright/test';

export const moneyExpect = baseExpect.extend({
  async toHaveMoney(locator: Locator, expected: { amount: string; currency: string }, options?: { timeout?: number }) {
    const name = 'toHaveMoney';
    const text = `${expected.currency}${expected.amount}`;
    let pass: boolean;
    let actual: string | null = null;
    try {
      await baseExpect(locator).toHaveText(text, options);
      pass = true;
    } catch {
      actual = await locator.textContent();
      pass = false;
    }
    if (this.isNot) pass = !pass;
    return {
      name,
      pass,
      expected: text,
      actual,
      message: () => `${this.utils.matcherHint(name, undefined, undefined, { isNot: this.isNot })}\n\n` +
        `Expected: ${this.isNot ? 'not ' : ''}${text}\nReceived: ${actual ?? '(matched)'}`,
    };
  },
});
```

The `try/catch` lives in support code that converts a failure into a matcher result.
That is the documented pattern; tests themselves never catch. Combine matcher modules
with `mergeExpects` in the suite's fixtures module.

## Component object

A component object takes a root `Locator` and scopes every locator to it, so the same
class works for each row, card or dialog:

```ts
export class BasketItem {
  readonly quantity: Locator;
  readonly removeButton: Locator;

  constructor(readonly root: Locator) {
    this.quantity = root.getByRole('spinbutton', { name: 'Quantity' });
    this.removeButton = root.getByRole('button', { name: 'Remove' });
  }

  async remove(): Promise<void> {
    await this.removeButton.click();
  }

  async expectQuantity(quantity: number): Promise<void> {
    await expect(this.quantity).toHaveValue(String(quantity));
  }
}

// in a spec
await basketPage.item('Trail shoes').expectQuantity(2);
```
