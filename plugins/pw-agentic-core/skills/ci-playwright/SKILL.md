---
name: ci-playwright
description: >-
  Playwright in CI: pinned runner image, shards and blob reports, workers, retry policy,
  traces and artefacts, flaky reporting. Use when changing CI, diagnosing a CI-only
  failure, or choosing retries or shards.
metadata:
  author: ianoflynnautomation
---

# Playwright in CI

CI is where the suite earns trust: every failure must be reproducible from its artefacts,
and a retry must never hide a defect. A repository's environments skill holds its own
runners, targets and secrets; this skill is the general shape.

## Critical rules

1. **Pin the runner to the Playwright version.** Use the official image tag that matches
   `@playwright/test` exactly (for example `mcr.microsoft.com/playwright:v<version>`), or
   install browsers with `npx playwright install --with-deps` at the same version.
2. **`forbidOnly: !!process.env.CI`.** A committed `test.only` fails the run.
3. **Retries in CI only, and few** (one or two). A test that passes on retry is reported as
   flaky and tracked; it is not a pass.
4. **Keep the evidence.** `trace: 'on-first-retry'` (or `retain-on-failure`),
   `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, and upload
   `playwright-report/` and `test-results/` as artefacts.
5. **Never target production.** The target comes from the environment profile; the config
   refuses a production URL.

## Sharding

```yaml
strategy:
  matrix:
    shard: [1/4, 2/4, 3/4, 4/4]
steps:
  - run: npx playwright test --shard=${{ matrix.shard }} --reporter=blob
  - uses: actions/upload-artifact@v4
    with: { name: blob-${{ strategy.job-index }}, path: blob-report }
# A later job downloads every blob-* artefact and runs:
#   npx playwright merge-reports --reporter=html,junit ./all-blob-reports
```

- `fullyParallel: true` lets shards balance by test, not by file.
- Size workers to what the system under test can serve, not to the runner's cores. A
  rate-limited API needs fewer workers, not more retries.

## Reporters

- `html` for people, `junit` or `json` for dashboards and test management, `github` for
  annotations on the pull request.
- Attach context with `testInfo.attach` (request ids, generated data) so the report alone
  explains a failure.

## Flaky tests in CI

- Report "passed on retry" separately and trend it.
- Quarantine through a tag and `grepInvert` in config, with an owner and a date; never by
  deleting or skipping in place.
- Reproduce a CI-only failure locally with the same image, the same worker count, and
  `--repeat-each`; compare a passing and a failing trace.

## Fast feedback

- `--only-changed` on pull requests for a quick signal, the full suite on merge.
- `--last-failed` to re-run what failed while fixing.
- A small critical-path tier runs first and on every deploy; cross-browser and device
  runs use that tier, not the full suite.

## Review checklist

- [ ] The runner image or browser install matches the pinned `@playwright/test` version.
- [ ] Retries are CI-only and few; flaky results are reported, not hidden.
- [ ] Traces, screenshots and the HTML report are uploaded on failure.
- [ ] Shards merge into one report.
- [ ] The target environment is explicit and cannot be production.
