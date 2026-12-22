---
name: network-mocking
description: >-
  Mocks in test code: page.route, fulfill, fetch-and-modify, HAR, WebSockets,
  schema-validated bodies, when a mock is allowed. Use for empty, error, slow or
  multi-page states and third parties.
metadata:
  author: ianoflynnautomation
---

# Network mocking

An acceptance test runs against the real application. A mock replaces part of that reality,
so every mock needs a reason the reader can see. For driving mocks from the CLI during a
heal or an exploration, see `playwright-cli` (`references/request-mocking.md`).

## When a mock is allowed

| Allowed                                                   | Not allowed                             |
| --------------------------------------------------------- | --------------------------------------- |
| States the environment cannot produce: empty, error, slow | The happy path of the system under test |
| Many records for paging or sorting                        | Data the seed could hold                |
| Third parties: payments, maps, email, analytics           | Hiding a flaky backend                  |
| Stable visual snapshots                                   | Making a failing assertion pass         |

A test whose assertion depends only on the mock proves the UI renders a fixture, not that
the product works. Say why on the scenario's test-design line.

## Patterns

```ts
// Fulfil with a body validated against the contract's schema.
await page.route('**/api/orders?*', route =>
  route.fulfill({ status: 200, json: OrderPageSchema.parse(emptyOrderPage) }),
);

// Error state.
await page.route('**/api/orders?*', route => route.fulfill({ status: 503, json: serviceUnavailableProblem }));

// Modify a real response (keeps the rest real).
await page.route('**/api/orders/*', async route => {
  const response = await route.fetch();
  const order = await response.json();
  await route.fulfill({ response, json: { ...order, status: 'Refunded' } });
});

// Abort a third party.
await page.route(/analytics\.example\.com/, route => route.abort());
```

- Register routes before the navigation that triggers the request.
- Match narrowly (path plus query); a broad `**/*` route hides real traffic.
- `context.route` applies to every page in the context, including popups.
- Remove a route with `page.unroute` when a later step needs the real response.
- Service workers can bypass routing; set `serviceWorkers: 'block'` when the app has one.
- WebSockets: `page.routeWebSocket(url, ws => ...)` to stub or observe messages.

## Mock bodies

- Keep them in the feature's mocks module or JSON fixtures, not inline in specs.
- Validate every body against the schema generated from the contract when it is loaded,
  so a contract change breaks the mock loudly instead of drifting.
- Build lists from a factory so the paging fields stay consistent.

## HAR replay

```ts
await page.routeFromHAR('tests/hars/checkout.har', { url: '**/api/**', update: false, notFound: 'fallback' });
```

- Record once with `update: true` against a known environment, review the file, commit it.
- Use for third-party-heavy flows, not for the system under test's own API.
- Re-record when the contract changes; a stale HAR is a silent mock.

## Review checklist

- [ ] Every mock is for an allowed state, and the scenario says why.
- [ ] Bodies are validated against the contract schema.
- [ ] Routes match narrowly and are registered before navigation.
- [ ] No assertion is only about the mocked data in a happy-path test.
