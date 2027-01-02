---
name: playwright-api-testing
description: >-
  API tests with Playwright's request fixture (APIRequestContext): REST or GraphQL status
  codes, schemas generated from the published contract (OpenAPI), business values, error
  formats such as RFC 9457 problem details, 401/403 auth matrices, paging, conflicts,
  contract drift. Use when writing, reviewing or repairing an API test.
metadata:
  author: ianoflynnautomation
---

# API tests with Playwright

An API test proves what a client of the running service can rely on: the response it
gets, the errors it gets, and who may call what. It never opens a browser. The
repository's own docs and API skill (its clients, helpers, paths and error format) win
where they are more specific. This skill is the general shape.

## Critical rules

1. **Call through the suite's client, not raw URLs in the spec.** A feature client wraps
   `APIRequestContext`, builds paths from route constants, and validates responses. Specs
   read as behaviour.
2. **Validate the shape, then assert the business values.** A schema check proves the
   contract. It doesn't prove the right order, total or record came back. Do both.
3. **The schema comes from the published contract** (OpenAPI, GraphQL schema, protobuf).
   Generate the types and validators from it, with whatever tool the repository uses (for
   example Zod, Ajv or TypeBox). A hand-written schema drifts silently.
4. **Every error path asserts the API's documented error format**: status, content type,
   the machine-readable error code or type, and field-level errors when the API returns
   them. Never assert the human-readable message.
5. **One representative rejection per parameter.** The full list of invalid values
   belongs to the service's own unit tests.
6. **Expected values are literals** from the factory input, the seeded record or the
   requirement. Never from a calculation that repeats the service's logic.
7. **Clean up what you create**, in the fixture that created it.
8. **Never test production.** Read the environment from config, and refuse a production
   base URL.

## The request fixture

```ts
import { test, expect } from '../fixtures'; // the suite's fixtures module

test('client should receive the order it placed', async ({ ordersClient, newOrder }) => {
  // newOrder: created by a fixture from buildOrder({ items: [twoShirtsAt20] }),
  // so its total is a literal from that input: '40.00'
  const order = await test.step('When a client reads the order', () => ordersClient.get(newOrder.id));
  await test.step('Then the order has the placed items and total', async () => {
    expect(order.items).toEqual(newOrder.items);
    expect(order.total).toBe('40.00');
  });
});
```

The client does the transport and the contract; the spec asserts only values:

```ts
async get(id: OrderId): Promise<Order> {
  const response = await this.request.get(`${Routes.orders}/${id}`);
  await expect(response).toBeOK();           // fails with the response status and details
  return OrderSchema.parse(await response.json());
}
```

- Set `baseURL` and default headers once: `use: { baseURL, extraHTTPHeaders }` in the
  project, or `playwright.request.newContext(...)` in a worker fixture (the built-in
  `request` fixture is test-scoped). Dispose a context you created in the fixture's
  teardown.
- Authenticate in a fixture: a token from a setup project or a worker-scoped login,
  attached as a header. Specs never fetch tokens.
- When the test is about a status, the client exposes the raw response (`getRaw`) so the
  spec can assert the exact code and error body.

## What to assert

| Behaviour | Assert |
| --- | --- |
| Read one | Status, schema, the identifying fields and the values the requirement names |
| List or search | Schema, that the expected record is present (narrow first: filter or id), order when specified |
| Paging | Page size honoured, next/previous links or cursors, an empty page beyond the last |
| Sorting | The order of known seeded records, as literals. Don't re-sort the response in the test |
| Create | Status (usually 201), `Location` or returned id, then read it back |
| Update | Status, then read it back; unchanged fields stay unchanged |
| Delete | Status, then a read returns not found |
| Idempotency | A repeated `PUT` or keyed `POST` returns the same result and creates nothing new |
| Async operation | `202 Accepted`, then poll the status or `Location` URL until it finishes |
| Validation error | Error format, status, and each field error by name and code |
| Not found | Error format and status for an unknown id, and for a malformed one |
| Conflict | A duplicate create returns 409; a stale update (`If-Match` / ETag) returns 412 |
| Rate limit | 429 with `Retry-After`, when the requirement covers it |
| Authorisation | The auth matrix below |

Environments hold more than your fixtures. Never assert a record is on page 1 of an
unfiltered list.

## Error formats

Assert the format the API documents. The default worked example is **RFC 9457 problem
details**:

```ts
const response = await ordersClient.listRaw({ pageSize: 0 });
await expectProblem(response, {                // a suite helper over status, content type and body
  status: 400,
  type: ProblemType.Validation,
  errors: { pageSize: 'Range' },
});
```

- Content type `application/problem+json`.
- `type` is a stable URI; assert it, not the human `title` or `detail`.
- Keep error types and codes as constants, not strings in specs.

Other formats follow the same rule, assert the machine-readable part:

- **A custom envelope** (`{ error: { code, fields } }`): assert `code` and each field.
- **JSON:API**: the `errors[]` entries' `status`, `code` and `source.pointer`.
- **GraphQL**: usually HTTP 200. Assert `errors[].extensions.code` and the `path`, and
  that `data` for that field is `null`. A GraphQL test that only checks the status
  passes on every error.

## Authorisation matrix

For a protected route, one test per row the requirement names, usually data-driven:

| Caller | Expected |
| --- | --- |
| No token | 401 with an error body |
| Expired or malformed token | 401 |
| Valid token, wrong role | 403 with an error body |
| Valid token, right role | Success |
| Same role, another method (`GET` allowed, `DELETE` not) | 403 for the forbidden method |
| Another tenant's or user's record | 404 or 403, as the requirement says; never 200 or the record's data |
| A body with a field the caller may not set (`role: 'admin'`) | Rejected, or ignored and not saved |

## Gotchas

- **`failOnStatusCode` is off by default.** A setup call that gets a 500 returns quietly,
  and the test fails later on something unrelated. Setup calls in fixtures pass
  `failOnStatusCode: true` or assert `toBeOK()`. Calls under test never do, because the
  status is what they assert.
- **Check the status before parsing.** `response.json()` throws on an empty `204` or an
  HTML error page, and hides the real status.
- **Don't concatenate query strings.** Use `params`, which encodes values:
  `request.get(Routes.orders, { params: { status: 'open', q: 'a&b' } })`.
- **Pick the body option for the content type:** `data` for JSON (serialised for you),
  `form` for `application/x-www-form-urlencoded`, `multipart` for file uploads
  (`{ file: { name, mimeType, buffer } }`).
- **Header names are lowercase in `headers()`**, and repeated headers (`Set-Cookie`)
  need `headersArray()`.
- **Reads can lag behind writes.** Search indexes, caches and async workers update
  later. Wait with `expect.poll`, never a sleep:
  `await expect.poll(async () => (await client.find(id))?.status).toBe('ready')`.
- **Sorting in the test is a computed oracle.** JavaScript's collation is not the
  database's, and a re-sort repeats the service's logic. Assert a known seeded order.
- **Schema strictness follows the contract.** If the contract allows additional
  properties, a strict schema fails on every additive change. Reject unknown fields
  only when the contract does.
- **Timestamps:** compare in UTC, in the format the contract names, and never against
  the test machine's clock to the second.
- **Don't assert response times** in functional tests. Performance has its own suite.
- **`page.request` shares the browser context's cookies.** Use it in a UI test to
  arrange data as the signed-in user. Use the `request` fixture for pure API tests.

## Procedure: add tests for an endpoint

1. Read the contract for the endpoint, and the requirement for what it must do.
2. Add or extend the feature client (typed method, schema validation, raw variant for
   error tests). No URLs or tokens in the spec.
3. Write the happy path, with read-back for writes.
4. Add one representative rejection per parameter, not found (unknown and malformed id),
   and conflicts if the endpoint writes.
5. Add the authorisation rows the requirement names, data-driven.
6. Break the behaviour and watch each new test fail, then check it's stable with
   `--repeat-each` and `--retries=0` (see the `test-design` skill for the procedures).
7. Confirm every created record is deleted by a fixture.

## Diagnostics

- API calls appear in the Playwright trace when tracing is on.
- On failure, attach the request (method, URL, body) and the response (status, headers,
  body) with `testInfo.attach`. Redact tokens, cookies and personal data.
- Send a request id or `traceparent` header so a failure maps to the service's logs.

## Contract drift

- Regenerate types and validators when the published contract changes, in their own change.
- Run a contract diff in CI to catch breaking changes before tests fail on them.
- A response that disagrees with the contract is a finding for the service, not a reason
  to loosen the schema.

## Review checklist

- [ ] The spec uses the feature client and constants; no raw URLs or tokens.
- [ ] Shape is validated with the generated schema in the client, and the spec asserts business values as literals.
- [ ] The status is checked before the body is parsed; setup calls fail loudly.
- [ ] Error paths assert the documented error format's code or type, and field errors; not messages.
- [ ] Writes are read back; conflicts and not-found cases are covered where the endpoint has them.
- [ ] Auth cases match the requirement's matrix, including the other-tenant row.
- [ ] No sleeps for lag, no re-sorting in the test, no response-time assertions.
- [ ] Data the test creates is cleaned up by its fixture; nothing depends on list position.
- [ ] No production base URL is reachable.
