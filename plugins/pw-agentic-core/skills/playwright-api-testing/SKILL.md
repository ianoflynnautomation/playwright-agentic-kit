---
name: playwright-api-testing
description: >-
  API tests with Playwright's request fixture: generated schemas, business values,
  problem-detail errors, auth matrices, paging, contract drift. Use when writing,
  reviewing or repairing an API test.
metadata:
  author: ianoflynnautomation
---

# API acceptance tests with Playwright

An API acceptance test proves what a client of the running service can rely on: the
response it gets, the errors it gets, and who may call what. It never opens a browser.
A repository's own API skill (its clients, helpers and paths) wins where it is more
specific; this skill is the general shape.

## Critical rules

1. **Call through the suite's client, not raw URLs in the spec.** A feature client wraps
   `APIRequestContext` and builds paths from route constants. Specs read as behaviour.
2. **Validate the shape, then assert the business values.** A schema check proves the
   contract; it does not prove the right order, total or record came back. Do both.
3. **The schema comes from the published contract.** Generate validators (Zod, Ajv,
   TypeBox) from the OpenAPI document the service publishes. A hand-written schema
   drifts silently.
4. **Every error path asserts the problem response.** Status, content type, and the
   problem `type` (RFC 9457), plus the field-level errors when the API returns them.
5. **One representative rejection per new parameter.** Exhaustive invalid-value loops
   belong to the service's own tests unless the suite already keeps a shared list.
6. **Clean up what you create**, in the fixture that created it.
7. **Never test production.** Read the environment from config, and refuse a production
   base URL.

## The request fixture

```ts
import { test, expect } from './fixtures.api';

test('client should receive the order it placed', async ({ ordersClient, newOrder }) => {
  const response = await test.step('When a client reads the order', () => ordersClient.get(newOrder.id));
  await test.step('Then the order has the placed items and total', async () => {
    expect(response.status()).toBe(200);
    const order = OrderSchema.parse(await response.json());
    expect(order.total).toBe(newOrder.expectedTotal);
  });
});
```

- Set `baseURL` and default headers once (`use: { baseURL, extraHTTPHeaders }` in the
  project, or `request.newContext` in a worker fixture).
- Authenticate in a fixture: a token from a setup project or a worker-scoped login,
  attached as a header. Specs never fetch tokens.
- Dispose a context you created (`await context.dispose()`) in the fixture teardown.

## What to assert

| Behaviour        | Assert                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Read one         | Status, schema, the identifying fields and the values the spec names                           |
| List or search   | Schema, that the expected record is present (narrow first: filter or id), order when specified |
| Paging           | Page size honoured, next/previous links or cursors, an empty page beyond the last              |
| Create / update  | Status, `Location` or returned id, then read it back                                           |
| Delete           | Status, then a read returns not found                                                          |
| Idempotency      | A repeated `PUT` or keyed `POST` returns the same result and creates nothing new               |
| Validation error | Problem `type`, status, and each field error by name and code                                  |
| Not found        | Problem `type` and status for an unknown id and for a malformed one                            |
| Authorisation    | The auth matrix below                                                                          |

Environments hold more than your fixtures. Never assert a record is on page 1 of an
unfiltered list.

## Problem details (RFC 9457)

```ts
await expectProblem(
  response, // a suite helper over status, content type and body
  { status: 400, type: ProblemType.Validation, errors: { pageSize: 'Range' } },
);
```

- Content type `application/problem+json`.
- `type` is a stable URI; assert it, not the human `title` or `detail` text.
- Keep problem types as constants, not strings in specs.

## Authorisation matrix

For a protected route, one test per row the spec names, usually data-driven:

| Caller                  | Expected                    |
| ----------------------- | --------------------------- |
| No token                | 401 with a problem body     |
| Valid token, wrong role | 403 with a problem body     |
| Valid token, right role | Success                     |
| Another tenant's record | 404 (do not leak existence) |

## Contract drift

- Regenerate validators when the published contract changes, in its own change.
- Run a contract diff tool in CI to catch breaking changes before tests fail on them.
- A response that disagrees with the contract is a finding for the service, not a reason
  to loosen the schema.

## Review checklist

- [ ] The spec uses the feature client and constants; no raw URLs or tokens.
- [ ] Shape is validated with the generated schema, and the business values are asserted.
- [ ] Error paths assert the problem `type` and status, and field errors where returned.
- [ ] Data the test creates is cleaned up by its fixture; nothing depends on list position.
- [ ] Auth cases match the spec's matrix; no production base URL is reachable.
