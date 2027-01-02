---
name: test-data
description: >-
  Test data for Playwright suites: seeded vs created records, factories and fake data,
  unique values across workers and shards, API setup, fixture-owned cleanup, records
  the UI creates, leftover sweeps, data-driven tests. Use when a test reads, creates or
  deletes data, or fails on duplicates (409), leftovers, or data another test changed.
metadata:
  author: ianoflynnautomation
---

# Test data

Most flaky and order-dependent tests are data problems. Every test either reads data
nobody changes, or creates its own and removes it. The repository's own docs and local
skills (its seed file, factories, prefixes and cleanup rules) win where they are more
specific. Read them first.

## Critical rules

1. **Read seeded data; create mutable data.** A seeded record is shared and read-only. A
   test that updates or deletes a record creates its own first.
2. **Seeded values live in one typed module**, generated from the seeder or checked
   against it. Specs import the constant; they never retype a name or a price.
3. **Created data is unique across workers, shards and concurrent runs.** Use a run id
   plus a random id (below). Don't use a worker index or a timestamp alone.
4. **Whatever creates data owns deleting it.** A fixture that creates a record deletes it
   after `use()`. A record the UI creates is registered with a tracker fixture, which
   deletes it. Cleanup reports a failure and never fails the test it serves.
5. **Set up through the API**, which runs the app's validation. Seed the database directly
   only for states the API cannot create. Drive the UI only for the behaviour under test.
6. **Don't change global state from a parallel test.** Tenant settings, feature flags,
   quotas and shared inboxes are shared data. Give the test its own tenant or account, or
   run it in an isolated serial project.
7. **Narrow before asserting.** Shared environments hold more than your data. Search,
   filter or open by id, and never depend on dataset size or list position.

## Seeded or created?

| The test... | Use |
| --- | --- |
| reads a record and checks how it is shown | a seeded constant |
| needs a state the seed lacks, but only reads it | add it to the seeder; mock it only if it cannot be seeded (empty, error) |
| creates, updates or deletes | a record a fixture creates, and deletes after |
| creates the record through the UI (the create flow itself) | the tracker fixture: register the id or unique name, and it is deleted after |
| needs many records (paging, sorting) | a dedicated seeded set; a mocked list only when seeding is impractical |
| changes a setting that affects everyone | its own tenant or account per worker |

## Unique values

```ts
import { randomUUID } from 'node:crypto';

// One id per run, shared by every shard: set TEST_RUN_ID in CI (e.g. the pipeline id).
export const runId = process.env.TEST_RUN_ID ?? randomUUID().slice(0, 6);
export const uniqueSuffix = () => `${runId}-${randomUUID().slice(0, 8)}`;
```

- `workerIndex` and `parallelIndex` restart in every shard, so two shards collide.
  Timestamps collide across machines.
- The run id in every name lets a sweep remove exactly one run's leftovers.
- For a search that must match nothing, use a long random string (`faker.string.alphanumeric(12)`).

## Factories

Examples use faker; any fake-data library, or none, works the same way.

```ts
export function buildOrder(overrides: Partial<NewOrder> = {}): NewOrder {
  return { customer: `PW ${faker.person.fullName()} ${uniqueSuffix()}`, items: [buildItem()], ...overrides };
}
```

- One factory per entity, returning a typed record with valid defaults.
- Overrides name only what the scenario cares about, so the spec shows intent.
- Prefix generated names (for example `PW`, or the repository's prefix) so leftovers can
  be found.
- A factory is pure: it returns data. A separate `create<Entity>ViaApi` helper or API
  client saves it.
- Build nested records from their own factories: `buildOrder({ customer: buildCustomer() })`.
- Keep field limits (length, allowed characters) in the factory, in one place. Fake-data
  libraries generate apostrophes, accents and long strings that the app may reject.
- Use generated values only where the value needs to be unique or realistic, never for a
  value the test asserts against a fixed expectation.
- Never seed the random generator globally (for example `faker.seed`): every worker would
  generate the same "unique" values. Attach the generated record to the report instead,
  so a failure can be reproduced.
- Use reserved domains (`example.com`, `example.test`) for email addresses and URLs. For
  email or OTP flows, use a unique address per test on the mail catcher's domain.

## Fixtures that own data

```ts
newOrder: async ({ ordersApi }, use, testInfo) => {
  const order = await ordersApi.create(buildOrder());
  await testInfo.attach('order', { body: JSON.stringify(order), contentType: 'application/json' });
  await use(order);
  await ordersApi.delete(order.id).catch((error) =>
    testInfo.annotations.push({ type: 'cleanup-failed', description: `order ${order.id}: ${error}` }));
},
```

`ordersApi` stands for the suite's API client fixture.

- **Test-scoped** for anything a test changes. **Worker-scoped** only for expensive,
  read-only resources (a tenant, a token, a per-worker account).
- **Model parent and child records as fixture dependencies.** `newOrder` depends on
  `newCustomer`; teardown runs in reverse, so the order is deleted before the customer.
- Report cleanup failures as an annotation or attachment. `console.warn` does not appear
  in the HTML report.
- Prefer a fixture to `beforeEach`: it is typed, lazy, and torn down even on failure.

For the tracker fixture (records the UI creates), worker-scoped API contexts, and seeding
in setup and teardown projects, read `references/fixtures.md`.

## Gotchas

- **The built-in `request` fixture is test-scoped.** A worker-scoped fixture must create
  its own context with `playwright.request.newContext()` and dispose of it.
- **Whose data is it?** `request` acts as the user in the config's `storageState`. When a
  record must belong to the signed-in page's user, create it with `page.request` (shares
  the page's cookies) or the same storage state.
- **Search and lists can lag behind the API.** A record created through the API may not
  be in a search index or cached list yet. Wait with a web-first assertion on the UI, or
  `expect.poll` on the API, never with a sleep.
- **A sweep can delete data another run or shard is still using.** A teardown project
  sweeps only prefixed records older than a cutoff (for example 24 hours). Sweeping this
  run's `runId` is safe only in a CI job that runs after every shard has finished.
- **Seeded dates that roll** (relative to today) need a clock or a mock, not a fixed
  string. Clock and timezone rules are in the `test-design` skill.
- **A test that deletes a seeded record breaks every later run**, not just this one.
  If it happened, restore the seed before debugging anything else.
- **Secrets and credentials** come from environment variables (an ignored `.env` in
  local runs), read in config. They are never in seeds, factories or committed files.
  Never put real personal data in test data.

## Data-driven tests

The loop shape (typed `readonly` table, case in the title) is in
`playwright-typescript-standards`. For the data itself:

- Load tables (inline, JSON or CSV) once at module level, typed and read-only. Never
  read files inside the test body.
- Cases that create records still use unique values and fixture cleanup.
- For a variant that applies to a whole project (locale, tenant, role), use an option
  fixture and `test.use`, not a loop.

## Procedure: diagnose a data failure

1. Run the test alone, then its file with `--workers=4 --retries=0`. Fails only in
   parallel: shared or colliding data.
2. Look for 409 / duplicate-key errors in the trace's network tab: a non-unique value.
3. Search the environment for leftovers with the prefix. Many leftovers mean a cleanup
   gap, usually a record the UI created that nobody tracked.
4. Check whether a seeded record was changed or deleted (compare it with the seeder).
5. If the record exists but the UI doesn't show it yet: indexing or cache lag. Wait on
   the condition.
6. Fix the cause (unique value, tracker, own record, narrowing). Never add a retry or a
   sleep.

## Review checklist

- [ ] Asserted values come from seeded constants or the factory's input, not retyped.
- [ ] Created values use the run id and a random id, and carry the prefix.
- [ ] Every created record is deleted: by its fixture, or through the tracker for records the UI created.
- [ ] No test updates or deletes a seeded record, or changes global settings in a parallel run.
- [ ] Setup goes through the API; direct database writes are justified.
- [ ] Assertions narrow before they look for a record; nothing depends on list size or order.
- [ ] No sleeps for index or cache lag; a web-first assertion or `expect.poll` instead.
- [ ] No secrets or real personal data in seeds, factories or the repository.
