---
name: network-mocking
description: >-
  Mock, stub or intercept network traffic in Playwright tests: page.route, fulfill,
  fetch-and-modify, abort, held requests for loading states, spying on requests, HAR,
  WebSockets, schema-validated bodies, when a mock is allowed, and why a route didn't
  apply. Use for empty, error, slow or multi-page states, third parties, or a mock that
  isn't taking effect.
metadata:
  author: ianoflynnautomation
---

# Network mocking

A test runs against the real application. A mock replaces part of that reality, so every
mock needs a reason the reader can see. The repository's own docs and mocking helpers
win where they are more specific. For driving mocks from the CLI during a heal or an
exploration, see the `playwright-cli` skill instead.

## When a mock is allowed

| Allowed | Not allowed |
| --- | --- |
| States the environment can't produce: empty, error, slow | The happy path of the system under test |
| Many records for paging or sorting | Data the seed could hold |
| Third parties: payments, maps, email, analytics | Hiding a flaky backend |
| Stable visual snapshots | Making a failing assertion pass |

A test whose assertion depends only on the mock proves the UI renders a fixture, not that
the product works. Say why the mock is needed in the test: a comment, or the scenario's
notes if the repository writes scenarios.

## Matching requests

Match on the parsed URL and the method. That is the default:

```ts
const isOrdersList = (url: URL) => url.pathname === '/api/orders';

await page.route(isOrdersList, async (route) => {
  if (route.request().method() !== 'GET') return route.fallback();
  await route.fulfill({ json: OrderPageSchema.parse(emptyOrderPage) });
});
```

- **A predicate on `URL`** matches regardless of query string and host. A regular
  expression is the alternative. Keep globs (`'**/api/orders'`) for simple paths only:
  a glob doesn't match when a query string is appended, and since Playwright 1.52
  globs don't support `?` or `[]`.
- **Routes match every method.** Check `route.request().method()`, and `fallback()` for
  the rest, or mocking a `POST` also breaks the `GET` on the same URL.
- **Match narrowly.** A broad `**/*` route hides real traffic.

## Patterns

```ts
// Error state
await page.route(isOrdersList, (route) => route.fulfill({ status: 503, json: serviceUnavailableProblem }));

// Only the first call fails; the retry gets the real response
await page.route(isOrdersList, (route) => route.fulfill({ status: 500, json: serverErrorProblem }), { times: 1 });

// Modify a real response, keeping the rest real
await page.route((url) => url.pathname.startsWith('/api/orders/'), async (route) => {
  const response = await route.fetch();
  const order = await response.json();
  await route.fulfill({ response, json: { ...order, status: 'Refunded' } });
});

// Abort a third party
await page.route((url) => url.hostname === 'analytics.example.com', (route) => route.abort());
```

**Loading states: hold the request instead of delaying it.** A fixed delay is a sleep; a
held request is deterministic:

```ts
let release!: () => void;
const held = new Promise<void>((resolve) => (release = resolve));
await page.route(isOrdersList, async (route) => {
  await held;
  await route.fulfill({ json: firstPage });
});

await ordersPage.goTo();
await ordersPage.expectLoading();
release();
await ordersPage.expectOrderCount(firstPage.items.length);
```

**Spying: assert what the app sends.** This is a legitimate use that doesn't replace the
response:

```ts
const submitted = page.waitForRequest((r) => r.url().endsWith('/api/orders') && r.method() === 'POST');
await checkoutPage.placeOrder();
expect((await submitted).postDataJSON()).toMatchObject({ items: [{ sku: 'SHIRT-M', quantity: 2 }] });
```

- `context.route` applies to every page in the context, including popups and pages
  opened later. `page.route` applies to one page.
- Register routes **before** the navigation or action that sends the request.
- Remove a route with `page.unroute` when a later step needs the real response.
- WebSockets: `page.routeWebSocket(url, (ws) => ...)` stubs or observes messages.

## Mocks live in fixtures

A named fixture puts the mock in the test's signature and keeps routes out of spec
bodies:

```ts
export const test = base.extend<{ emptyOrders: void }>({
  emptyOrders: async ({ page }, use) => {
    await page.route(isOrdersList, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ json: OrderPageSchema.parse(emptyOrderPage) })
        : route.fallback());
    await use();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  },
});

test('visitor should see a prompt to shop when there are no orders', async ({ emptyOrders, ordersPage }) => {
  // ...
});
```

When a whole file shares the state, an option fixture (`test.use({ ordersState: 'empty' })`)
is the alternative.

## Mock bodies

- Keep them in the feature's mocks module or JSON fixtures, not inline in specs.
- Validate every body against the schema generated from the contract when it's loaded,
  so a contract change breaks the mock loudly instead of drifting.
- Build lists from a factory so the paging fields stay consistent.
- A fixed mock body is a valid oracle: assert its literal values, not values computed
  from it.

## Gotchas

- **Some requests can't be routed by the browser.** Fetches made on the server during
  server-side rendering (Next.js, Nuxt, Remix and similar), calls through the `request`
  fixture, and requests answered by a service worker never reach `page.route`. For
  service workers, set `serviceWorkers: 'block'`. For server-side fetches, use the app's
  test mode or a mock server the app points at (for example MSW, WireMock, or a mock
  generated from the OpenAPI document).
- **Cross-origin mocks need CORS headers.** Fulfilling an API on another origin without
  `Access-Control-Allow-Origin` (and, for preflighted requests, a mocked `OPTIONS`) makes
  the browser block the response. The UI then shows a network error, not your mock.
- **The last registered handler runs first.** `route.fallback()` passes the request to
  the next matching handler; `route.continue()` sends it to the network and skips every
  other handler. A test's mock layered on a fixture's mock needs `fallback()`.
- **Handlers still running at teardown** throw "route handler after page closed". Call
  `page.unrouteAll({ behavior: 'ignoreErrors' })` (or `'wait'`) in the fixture's
  teardown.
- **A route registered after `goto`** misses the requests fired during load.

## HAR replay

```ts
await page.routeFromHAR('tests/hars/checkout.har', {
  url: '**/api/**',
  update: false,
  notFound: 'fallback',
});
```

- Record once with `update: true` against a known environment. `updateContent: 'embed'`
  and `updateMode: 'minimal'` keep the file small enough to review.
- **A HAR contains secrets**: auth headers, cookies, tokens and personal data. Strip them
  before committing, and review the file like code.
- Use HAR for third-party-heavy flows, not for the system under test's own API.
- Re-record when the contract changes; a stale HAR is a silent mock.

## Procedure: a mock didn't apply

1. Open the trace's network tab. A fulfilled request is marked as coming from a route;
   a real one isn't.
2. Check the method: does the handler `fallback()` the method the app actually sent?
3. Check the match: log `route.request().url()` in a catch-all handler, or use
   `page.on('request', (r) => console.log(r.method(), r.url()))` while debugging, and
   compare it with the predicate.
4. Check the order: was the route registered before the navigation? Is a later handler
   calling `continue()` and skipping yours?
5. Check where the request comes from: server-side rendering, a service worker or
   another page (use `context.route`).
6. Cross-origin: does the fulfilled response carry the CORS headers?
7. Remove the debug logging before you finish.

## Review checklist

- [ ] Every mock is for an allowed state, and the test says why.
- [ ] Routes match on the parsed URL and the method, and are registered before the request fires.
- [ ] Mocks come from fixtures, not route calls in the spec body; teardown unroutes.
- [ ] Bodies are validated against the contract schema.
- [ ] Loading states hold the request; no `setTimeout` delays in handlers.
- [ ] No assertion is only about the mocked data in a happy-path test.
- [ ] A committed HAR contains no tokens, cookies or personal data.
