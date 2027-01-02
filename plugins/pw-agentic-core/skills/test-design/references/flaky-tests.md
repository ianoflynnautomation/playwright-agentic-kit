# Flaky tests

Read this when a test passed on retry, fails only sometimes, or fails only in CI. Retry
and quarantine policy in CI belongs to the `ci-playwright` skill, or to the
repository's CI docs.

## Policy

- **Retries are a signal, not a fix.** "Passed on retry" is reported as flaky and tracked.
- **Quarantine, don't ignore.** Tag the test as the suite defines, exclude the tag from
  gating runs, open a ticket with an owner and a date, then fix or delete it within that
  window. Keep the quarantine list short and visible.
- **Delete low-value tests.** A test that duplicates a cheaper layer, or that nobody can
  explain, costs more than it protects.

## Triage procedure

1. **Reproduce with retries off** (use the repository's package runner in place of `npx`).
   ```bash
   npx playwright test path/to/file.spec.ts -g "title" --repeat-each=30 --retries=0 --workers=1
   npx playwright test path/to/file.spec.ts --repeat-each=10 --retries=0 --workers=4 --fully-parallel
   ```
   Fails only under `--workers=4`: shared state or data. Fails on one worker too: a race
   in the test or the app. CI only: match CI's image, worker count, browser and
   `baseURL`, and check CPU throttling with `--workers` equal to CI's.
2. **Compare a passing trace with a failing one** (`npx playwright show-trace <zip>`).
   Find the first step where they diverge: a request order, a missing response, an
   element that re-rendered.
3. **Classify the cause** using the table below.
4. **Fix the cause.** The fix is a wait on a user-visible condition, owned or narrowed
   data, or a pinned clock, flag or locale. It is not a longer timeout, a retry around a
   step, or `force: true`.
5. **Measure the fix.** The same command that failed now passes every time. "It passed
   once after the change" is not evidence.

## Common causes

| Symptom in the trace                                      | Likely cause                         | Fix                                                         |
| --------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| Click lands, nothing happens                              | Clicked before hydration / handler attach | Assert a ready signal (enabled button, loaded data) first |
| Element detached / strict-mode violation intermittently   | List re-renders during the action    | Locate by stable role and name; assert the list settled     |
| Assertion sees the previous value                         | Read before the update arrived       | Web-first assertion on the new value, not a one-shot read   |
| Item missing under parallel runs                          | Another test changed or deleted it   | Own the data; unique names; narrow by id                    |
| Fails near midnight, month end, or in another timezone    | Real clock or local timezone         | `page.clock`, `timezoneId`, fixed dates in data             |
| `waitForResponse` never resolves                          | Waiter registered after the action   | Create the promise before the action                        |
| Passes locally, times out in CI                           | Slower machine, cold caches, rate limits | Fewer workers; find the slow step in the trace (see the `devtools` skill if available) |
| Screenshot differs by a few pixels                        | Fonts or rendering differ by platform | Generate baselines in the pinned CI container; mask dynamic regions |
