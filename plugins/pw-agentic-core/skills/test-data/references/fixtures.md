# Data fixtures: longer patterns

Read this when a test creates a record through the UI, when a fixture needs an API
context shared by a worker, or when setting up seeding and leftover sweeps. Adapt the
names to the repository's API client and fixture files.

## Tracker fixture: records the UI creates

A test of a create flow makes its record through the UI, so no fixture created it. The
test registers what it made, and the tracker deletes it in teardown.

```ts
type Created = { kind: 'order' | 'customer'; id: string };

export const test = base.extend<{ track: (record: Created) => void }>({
  track: async ({ request }, use, testInfo) => {
    const created: Created[] = [];
    await use((record) => created.push(record));
    for (const { kind, id } of created.reverse()) {
      const response = await request.delete(`/api/${kind}s/${id}`);
      if (!response.ok() && response.status() !== 404) {
        testInfo.annotations.push({ type: 'cleanup-failed', description: `${kind} ${id}: ${response.status()}` });
      }
    }
  },
});
```

In the test, capture the id from the response the UI triggers. Start waiting before the
click:

```ts
test('customer should create an order from the cart', async ({ page, track }) => {
  const created = page.waitForResponse((r) => r.url().endsWith('/api/orders') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Place order' }).click();
  const order = await (await created).json();
  track({ kind: 'order', id: order.id });

  await expect(page.getByRole('heading', { name: `Order ${order.number}` })).toBeVisible();
});
```

If the id isn't in a response, register the unique name the test typed. The tracker
looks it up through the API and deletes it.

## Worker-scoped API context

The built-in `request` fixture is test-scoped, so a worker fixture creates its own:

```ts
export const test = base.extend<{}, { adminApi: APIRequestContext }>({
  adminApi: [async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: process.env.API_URL,
      extraHTTPHeaders: { Authorization: `Bearer ${process.env.ADMIN_API_TOKEN}` },
    });
    await use(context);
    await context.dispose();
  }, { scope: 'worker' }],
});
```

Use it only for read-only or per-worker resources. Data a single test changes still
comes from a test-scoped fixture.

## One account or tenant per worker

When tests must change settings that affect the whole account, give each parallel
worker its own:

```ts
workerAccount: [async ({ adminApi }, use, workerInfo) => {
  const account = await createAccount(adminApi, `PW worker ${workerInfo.parallelIndex} ${uniqueSuffix()}`);
  await use(account);
  await deleteAccount(adminApi, account.id);
}, { scope: 'worker' }],
```

Sign-in for that account (storage state per worker) is covered by the
`playwright-authentication` skill, if it is installed.

## Seeding and sweeping with setup and teardown projects

Prefer projects to `globalSetup` / `globalTeardown`. Project steps get traces, fixtures
and a place in the report.

```ts
// playwright.config.ts
projects: [
  { name: 'seed', testMatch: /seed\.setup\.ts/, teardown: 'sweep' },
  { name: 'sweep', testMatch: /sweep\.teardown\.ts/ },
  { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['seed'] },
],
```

- **Seed setup:** make the seed idempotent (create if missing), then check that a few
  seeded constants exist, so a drifted seed fails once, clearly, instead of in 40 tests.
- **Sweep teardown:** delete only prefixed records older than a cutoff (for example 24
  hours). Fixtures and the tracker clean up this run's records; the sweep catches what a
  killed run left behind. Never sweep every prefixed record: another run on the same
  environment is still using its own.
- **With sharding, every shard runs the setup and teardown projects,** and all shards
  share one `runId`. The seed must therefore be idempotent, and a sweep by `runId` belongs
  in a CI job that runs after every shard has finished, never in a shard's teardown.
