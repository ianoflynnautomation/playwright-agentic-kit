---
name: test-design
description: >-
  Test design for Playwright suites: choosing scenarios (boundaries, states, roles,
  risk), assertions that can fail, independent oracles, isolation, determinism,
  known-bug handling (test.fail, fixme, skip), flaky tests, and the false-green
  patterns in agent-written tests. Use when planning test cases, writing or reviewing
  a test, or when a test is flaky or passes without proving its title.
metadata:
  author: ianoflynnautomation
---

# Test design

A test is documentation of behaviour that happens to execute. A reader should learn what
the product does from the test alone, and a failure should point to one broken behaviour.

These rules hold in any suite: BDD or arrange-act-assert wording, page objects or not,
with or without a written-spec process. The repository's own conventions (`AGENTS.md`,
`CLAUDE.md`, contributing docs, local skills) win where they are more specific. Read
them before applying this skill.

## Critical rules

1. **A test must be able to fail, and you must have seen it fail.** Break the behaviour
   and watch the test go red before you trust the green. Procedure below.
2. **Expected values come from an independent oracle**: the requirement, the seeded or
   created record, or a fixed mock body. Never from a re-implementation of the app's
   calculation. A helper that repeats the app's formula passes with the app's bug.
3. **No logic in test bodies.** No `if`, `switch`, `try/catch` or computed expectations.
   A test that needs `if` is two tests, or a `test.skip(condition, reason)` at the top.
   Loops only generate tests, from a `readonly` table, with the case in the title.
4. **Hermetic and independent.** Each test owns or selects its data, runs in any order,
   on any worker, alone or with the whole suite, and leaves nothing that changes another
   test's result.
5. **One behaviour per test, named after it.** Every noun in the title has an assertion.
   A long test is usually several behaviours, or setup driven through the UI.
6. **Set up through the fastest reliable channel.** Arrange via API, seeding or stored
   auth state; drive the UI only for the behaviour under test.
7. **Deterministic or deleted.** A test that changes result without a code change is a
   defect. Fix the cause, quarantine it with an owner and a date, or delete it.
8. **Cheapest layer that proves the rule.** Unit < API < UI. One layer owns each rule; a
   UI test does not re-prove validation the API or unit tests own. If that cheaper layer
   lives in another repository, recommend the test there instead of adding it here.
9. **Never weaken a test to get green.** No looser assertion, changed title, added retry,
   raised timeout, `force: true` or skip to make a failure go away. A real app bug is
   reported, and the test is marked `test.fail()`, not rewritten to expect the bug.

## Choosing scenarios

Start from the requirement, not the page. Derive cases with a technique: equivalence
classes, boundary values (min−1, min, max, max+1, empty), decision tables (one case per
distinct outcome), state transitions (each allowed move plus one forbidden one) and a
role matrix. Keep only cases that could catch a different bug. For worked examples,
read `references/coverage-techniques.md`.

Default checklist per feature. Consider each; skip with a reason, don't skip silently:

- happy path, end to end, at the layer that owns it
- validation and boundaries
- empty, error, slow and partial states (mock only what cannot be seeded)
- permissions: each role, another user's record, signed out
- navigation: refresh, back, deep link to the state
- double submit, concurrent edit, stale data
- paging, sorting and filtering over more data than one page

Prioritise by risk (how likely it breaks × what it costs when it does). Only the
top-risk, user-critical paths go in the smoke / critical-path tier; keep that tier small
enough that people run it on every change.

## Assertions that can fail

- **Assert the outcome, not the presence.** `toHaveText`, `toHaveValue`, `toHaveURL`,
  `toHaveCount(n)` and `toMatchAriaSnapshot` prove content. `toBeVisible()` on a
  container that always renders proves nothing.
- **Anchor negative assertions.** `not.toBeVisible()`, `toHaveCount(0)` and
  `not.toHaveText()` pass on a page that has not loaded yet. First assert something that
  proves the view settled, then assert the absence:

  ```ts
  await expect(page.getByRole('row', { name: 'Order 1042' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Cancelled/ })).toHaveCount(0);
  ```

- **Exact over partial.** A substring or regex match on a generated value can match the
  wrong record. Match the whole value, or the unique part you created.
- **Narrow before asserting in shared data.** Search, filter or open by id before
  asserting an item exists; never assume it is on page 1 of an unfiltered list.
- **One expected result, one assertion.** When one test checks several independent
  fields, use `expect.soft` so every mismatch is reported, then a hard assertion before
  any step that depends on them.
- **Literal expected values.** Write `'€24.60'`, not `price * qty * 1.23`. A shared
  helper may *reshape* input data (format a date, pick a field); it may never *compute*
  a business result the app also computes.

## False greens: what to look for first

These are the failure modes that recur, especially in agent-written tests. Check every
new or changed test against them.

| Failure mode | What it looks like | Check |
| --- | --- | --- |
| Overclaiming title | "should show the order's details" but only the card's visibility is asserted | Every noun in the title has an assertion |
| Cannot fail | `toBeVisible()` on an always-rendered container; `toHaveCount(0)` before load | Break the behaviour and confirm red |
| Oracle copied from app | Expected value computed the way the component computes it | Expected values trace to the requirement or the record |
| Mocking the happy path | `route.fulfill` on the path under test, so the test asserts the mock | Mocks only for states that cannot be seeded |
| Waiting on time | `waitForTimeout`, `networkidle`, hand-rolled polling loops | Web-first assertion, or `expect.poll` / `toPass` for non-DOM |
| Quiet scope change | Looser assertion, renamed title or skipped case to reach green | Diff against the requirement; titles unchanged |
| Environment assumption | Fixture asserted first on an unfiltered list; depends on dataset size | Narrow first, then assert |
| Shared state | `page` created in `beforeAll`; `describe.serial`; one test reading another's record | Run the test alone and the file with `--workers=4` |
| Layer duplication | UI test re-proving a validation rule owned by the API or unit tests | One owner per rule |
| Fixing the symptom | Raised timeout, added retry, `force: true` | Root cause named; fix is a wait condition or a data change |

## Isolation and determinism: Playwright gotchas

- **Don't share a `page` between tests.** Playwright gives each test a fresh context.
  A `page` created in `beforeAll` and reused carries cookies, storage and DOM state
  between tests. If the steps are one journey, make them one test with `test.step`s.
- **Avoid `test.describe.serial`.** It hides dependencies and turns one failure into a
  cascade. Design for `fullyParallel: true`.
- **Prefer fixtures to hooks.** Setup and cleanup live in a fixture (cleanup after
  `use()`, and cleanup failure is logged, not thrown). Use `beforeEach` only for a step
  every test in the file needs and the reader must see.
- **Start waiting for a response before the action that triggers it**, and only when the
  response is the behaviour:

  ```ts
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/orders') && r.ok());
  await page.getByRole('button', { name: 'Save' }).click();
  await saved;
  ```

- **Install the clock before navigation.** `await page.clock.install({ time: ... })` (or
  `setFixedTime`) before `page.goto`, then `fastForward` / `runFor` to move time. Set
  `timezoneId` and `locale` in config so dates render the same everywhere.
- **Pin what the test assumes.** Feature flags, configuration and locale are set by the
  test or its project, not inherited from whatever the environment serves today.
- **Random data is for uniqueness, not assertions.** Generate unique names so workers
  and retries never collide; assert on the value you generated, never on a random pick.
- **Stub third parties** (payment, maps, email, analytics) at the network layer; cover
  the real integration with a contract test.
- **Visual snapshots:** `toHaveScreenshot` already disables animations and hides the
  caret. You still mask dynamic regions (`mask: [...]`), fix the viewport, and generate
  baselines in the same pinned container CI uses.

## Known bugs, holds and skips

| Situation | Use |
| --- | --- |
| The app is wrong and a fix is tracked | `test.fail()` plus an `issue` annotation. It goes red when fixed, so someone restores it |
| The test itself cannot run yet (missing fixture, env) | `test.fixme()` plus an `issue` annotation |
| Not applicable to this browser, project or platform | `test.skip(condition, 'reason')` at the top of the test |
| Legitimately slow (large export, long workflow) | `test.slow()`. Never for a flake |
| Expected behaviour is undecided | Don't write the test. Record the open question with the scenario |

```ts
test('refund shows the original payment method', {
  annotation: { type: 'issue', description: 'https://tracker.example/PAY-412' },
}, async ({ page }) => {
  test.fail(); // PAY-412: shows "Card" for PayPal refunds
  // ...assert the correct behaviour, unchanged
});
```

An unconditional `test.skip()` or `test.only()` never lands. The config sets
`forbidOnly: !!process.env.CI`.

Some agent workflows reserve all of these markers for people, and their hooks refuse them in
an agent's edit (the agentic kit does). There, report the bug or blocker in your hand-off and
leave the test as it is; a person or the workflow records the hold.

## Procedure: prove the test can fail

Run this for every new test, and for every test whose assertion you changed.

1. Run the test green once.
2. Break the **behaviour**, not the test. Choose the first that applies:
   - App code in this repository: change the implementation (return the wrong value,
     remove the handler) in your working tree.
   - App elsewhere: corrupt the one field the test is about, in a temporary local edit:
     ```ts
     await page.route('**/api/orders/*', async (route) => {
       const response = await route.fetch();
       const body = await response.json();
       await route.fulfill({ response, json: { ...body, total: body.total + 1 } });
     });
     ```
   - Last resort: change the expected literal. This proves only that the assertion
     runs, not that it targets the right element. Say so when you report.
3. Run again. It must fail **on the assertion for that behaviour**, not on a setup
   timeout or a different step. A failure elsewhere means the test cannot prove its title.
4. Revert the break and confirm the working tree (for example `git diff`) shows no
   temporary code.
5. Report the command and the failing assertion line.

## Procedure: prove the test is stable

Use the repository's test script if it wraps Playwright (its package scripts or docs name
it), passing these flags through, and its package runner (`npx`, `pnpm exec`,
`yarn`, `bunx`) in place of `npx`. `-g` is a regular expression: escape `( ) ? . $ [ ]` in titles.

```bash
# isolated, retries off so a flake cannot hide
npx playwright test path/to/file.spec.ts -g "exact title" --repeat-each=20 --retries=0 --workers=1
# under parallel load, to expose shared state
npx playwright test path/to/file.spec.ts --repeat-each=5 --retries=0 --workers=4 --fully-parallel
```

Report both commands and their summary lines. "It passed" without the output is not
evidence. If any run fails, it is flaky: read `references/flaky-tests.md`.

## If you wrote the test

- Watch it fail first (procedure above). Don't special-case the test or the app to pass.
- Show the failing run, the passing run and the `--repeat-each` output in your report.
- Don't approve your own test. A reviewer with a fresh context, another agent or a human,
  reads the diff against the requirement. Self-review in the same context shares your
  blind spots.
- When a hook or lint blocks an edit, fix the cause. Don't route around the rule.

## Where the rest lives

Load these only when the task needs them. If a skill is not installed in this repository,
follow the repository's own docs.

- Written scenarios/specs (titles, oracles, drift checks): `references/written-scenarios.md`
- A test passed on retry or fails only sometimes: `references/flaky-tests.md`
- Trace, screenshots, step titles, attachments: `references/diagnostics.md`
- Factories, seeded vs created data, cleanup: `test-data`
- When a mock is allowed and how to write it: `network-mocking`
- Sign-in, storage state, roles: `playwright-authentication`
- Retries, shards, workers, quarantine in CI: `ci-playwright`
- Types, locators, fixtures, matcher list: `playwright-typescript-standards`
- Would the tests notice corrupted data? `mutation-audit`

## Review checklist

- [ ] The title names one behaviour, and every noun in it has an assertion.
- [ ] Someone saw it fail on the behaviour's assertion; the break is reverted.
- [ ] Expected values are literals traced to the requirement or the record, not to the app's calculation.
- [ ] Negative assertions are anchored after proof that the view settled.
- [ ] No `if` / `try` / computed expectations in the body; loops only generate tests.
- [ ] Data is owned or narrowed; the test passes alone and under `--workers=4`.
- [ ] No shared `page`, no `describe.serial`, no `beforeAll` mutable state.
- [ ] Setup goes through API, seed or storage state; the UI is driven only for the behaviour.
- [ ] No `waitForTimeout` or `networkidle`; clock, timezone, locale and flags are pinned.
- [ ] Mocks only for states that cannot be seeded, on paths other than the one under test.
- [ ] Known bugs use `test.fail()` with an issue link; no weakened assertion, no unconditional skip.
- [ ] The rule isn't already owned by a cheaper layer.
- [ ] `--repeat-each` output with `--retries=0` is in the report.
