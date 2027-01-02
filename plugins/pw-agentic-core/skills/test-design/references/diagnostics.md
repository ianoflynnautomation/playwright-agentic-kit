# Failure diagnostics

Read this when configuring artefacts, writing step titles, or when a failure cannot be
understood from the report. A failing test should be debuggable from the CI report alone.

## Config defaults

```ts
use: {
  trace: 'on-first-retry',
  screenshot: 'only-on-failure',
  video: 'retain-on-failure', // drop if storage is tight
},
```

Use `trace: 'retain-on-failure'` instead when CI runs with `retries: 0`, because
`on-first-retry` never records without a retry.

## In the test

- **Step titles are the report outline.** Write them for the person reading a failure
  at 2 a.m. Use `test.step(title, body, { box: true })` on helper steps so the error
  points at the call site, not inside the helper.
- **Assertion messages** where the subject isn't obvious:
  `await expect(rows, 'cancelled orders').toHaveCount(0)`.
- **Attach context** with `testInfo.attach` (generated data, request ids, seeds), not
  `console.log`:
  ```ts
  await testInfo.attach('order', { body: JSON.stringify(order, null, 2), contentType: 'application/json' });
  ```
- **Correlate with the backend.** Send a request id or `traceparent` header
  (`extraHTTPHeaders`, or per request) so a failing test maps to server logs.

## Artefacts an agent can read without a browser

- `error-context.md` beside a failure in `test-results/`: the page's aria snapshot at
  failure. It is often enough to see a wrong heading, a missing row or an error banner.
- The trace zip: `npx playwright show-trace <zip>` for a human. An agent reads the
  network and console entries.
- The HTML report: `npx playwright show-report`.

An investigator that can reproduce a failure from these alone can run in CI.
