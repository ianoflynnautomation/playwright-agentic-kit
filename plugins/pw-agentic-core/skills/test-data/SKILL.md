---
name: test-data
description: >-
  Test data: seeded vs created records, factories, unique values, API setup,
  fixture-owned cleanup, parallel-safe data. Use when a test reads, creates or deletes
  data, or fails on data another test changed.
metadata:
  author: ianoflynnautomation
---

# Test data

Most flaky and order-dependent tests are data problems. Every test either reads data that
nobody changes or creates its own and removes it. A repository's conventions skill wins
where it is more specific (its seed file, its factories, its cleanup rules).

## Critical rules

1. **Read seeded data; create mutable data.** A seeded record is shared and read-only. A
   test that updates or deletes creates its own record first.
2. **Seeded values live in one typed module**, mirrored from the seeder. Specs import the
   constant; they never retype a name or a price.
3. **Created data is unique.** Generated values carry a unique suffix (worker index,
   timestamp, random id) so parallel workers and retries never collide.
4. **The fixture that creates data deletes it**, after `use()`. Cleanup logs and continues;
   it never fails the test it serves.
5. **Set up through the fastest reliable channel.** API calls or seeding, not clicking
   through the UI, unless the UI is the behaviour under test.
6. **Shared environments hold more than your data.** Narrow (search, filter, id) before
   asserting a record exists. Never depend on dataset size or list position.

## Seeded or created?

| The test...                                     | Use                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| reads a record and checks how it is shown       | a seeded constant                                                    |
| needs a state the seed lacks, but only reads it | a seeded record added to the seeder, or a mock for unseedable states |
| creates, updates or deletes                     | a record created by a fixture, deleted after                         |
| needs many records (paging, sorting)            | a mock of the list response, or a dedicated seeded set               |

## Factories

```ts
export function buildOrder(overrides: Partial<NewOrder> = {}): NewOrder {
  return { customer: `PW ${faker.person.fullName()} ${uniqueSuffix()}`, items: [defaultItem], ...overrides };
}
```

- One factory per entity, returning a typed record with valid defaults.
- Overrides name only what the scenario cares about, so the spec shows intent.
- Prefix generated names (for example with `PW`) so a sweep can remove leftovers.
- Use faker for values that only need to be unique or realistic; never for a value the
  test asserts against a fixed expectation.
- Attach the generated record to the report, so a failure can be reproduced. Never call
  `faker.seed` globally: every parallel worker would then generate the same "unique" value.
- Keep a factory pure. It returns data; a separate `create<Entity>ViaApi` helper saves it.
- Build nested records from their own factories: `buildOrder({ customer: buildCustomer() })`.
- Put field limits (length, allowed characters) in the factory, in one place.
- Use reserved domains (`example.com`, `example.test`) for email addresses and URLs.
- For a search that must match nothing, use `faker.string.alphanumeric(12)`.

## Fixtures that own data

```ts
newOrder: async ({ ordersClient }, use) => {
  const order = await ordersClient.create(buildOrder());
  await use(order);
  await ordersClient.delete(order.id).catch(error => console.warn(`cleanup: ${error}`));
},
```

- Test-scoped for anything a test changes. Worker-scoped only for read-only, expensive
  resources (a tenant, a token).
- Prefer a fixture to `beforeEach`: it is typed, lazy and torn down even on failure.

## Time and identity

- Freeze or set time with `page.clock` for date-dependent UI; set `timezoneId` and
  `locale` in config.
- Seeded dates that roll (relative to today) need a mock or a clock, not a fixed string.
- Never put real personal data or secrets in seeds or factories.

## Review checklist

- [ ] Asserted values come from the seeded constants or the factory's input, not retyped.
- [ ] Created data is unique, prefixed, and removed by its fixture.
- [ ] No test updates or deletes a seeded record.
- [ ] Assertions narrow before they look for a record; nothing depends on list size or order.
- [ ] Time-dependent output is pinned by a clock or a mock.
