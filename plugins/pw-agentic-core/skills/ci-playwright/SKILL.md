---
name: ci-playwright
description: >-
  Playwright in CI: pinned runner image or browser install, Docker container settings,
  shards and blob reports with merge-reports, workers, retry policy, traces and artifacts,
  visual snapshots across operating systems, flaky and quarantined tests, fast feedback on
  pull requests. Use when setting up or changing CI (GitHub Actions or any other system),
  when a test passes locally but fails in CI, or when choosing retries, workers or shards.
metadata:
  author: ianoflynnautomation
---

# Playwright in CI

CI is where the suite earns trust: every failure must be reproducible from its artifacts,
and a retry must never hide a defect. The rules below are behaviours, and apply to any CI
system; the examples use GitHub Actions. The repository's docs (or its environments skill)
hold its own runners, targets and secrets, and win where they are more specific.

## Critical rules

1. **Pin the browsers to the Playwright version.** Use the official image whose tag matches
   `@playwright/test` exactly (`mcr.microsoft.com/playwright:v<version>-<distro>`, for example
   `-noble`), or run `npx playwright install --with-deps <browsers>` after `npm ci`. A
   mismatch fails with "Executable doesn't exist".
2. **`forbidOnly: !!process.env.CI`.** A committed `test.only` fails the run.
3. **Retries in CI only, and few** (one or two). A test that passes on retry is reported as
   flaky and tracked; it is not a pass. Retries are a person's decision in config: an agent
   in a guarded workflow (the agentic kit refuses `retries` above 0) recommends the change
   instead of making it.
4. **Keep the evidence.** With retries: `trace: 'on-first-retry'`. With `retries: 0`:
   `trace: 'retain-on-failure'`, because `on-first-retry` then never records. Add
   `screenshot: 'only-on-failure'` and `video: 'retain-on-failure'`, and upload
   `playwright-report/` and `test-results/` **whether or not the tests passed**.
5. **Never target production.** The target comes from the environment, and the config
   refuses a production host:

   ```ts
   const baseURL = process.env.BASE_URL ?? 'http://localhost:3000';
   if (/(^|\.)example\.com$/.test(new URL(baseURL).hostname)) {
     throw new Error(`Refusing to test production: ${baseURL}`);
   }
   ```

## Config for CI

With the guard above defining `baseURL`:

```ts
export default defineConfig({
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined, // scale out with shards; raise only if the app can serve it
  fullyParallel: true, // shards balance by test, not by file
  maxFailures: process.env.CI ? 20 : undefined, // a broken environment stops early
  reporter: process.env.CI ? [['blob'], ['github']] : [['html']], // unsharded CI: 'html' in place of 'blob'
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    timezoneId: 'UTC', // the runner and a laptop disagree otherwise
    locale: 'en-GB', // whichever the suite's expected values assume
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: 'npm run start',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
```

Size workers to what the system under test can serve, not to the runner's cores. A
rate-limited API needs fewer workers, not more retries.

## Sharding and one merged report

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    container:
      image: mcr.microsoft.com/playwright:v1.x.y-noble # = @playwright/test
      options: --ipc=host
    strategy:
      fail-fast: false # one failing shard must not cancel the others
      matrix:
        shard: [1/4, 2/4, 3/4, 4/4]
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npx playwright test --shard=${{ matrix.shard }}
        env:
          HOME: /root # Firefox in the container on hosted runners
      - uses: actions/upload-artifact@v4
        if: ${{ !cancelled() }} # the failing shard's report is the one you need
        with:
          name: blob-${{ strategy.job-index }}
          path: blob-report
          retention-days: 7

  report:
    needs: test
    if: ${{ !cancelled() }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - uses: actions/download-artifact@v4
        with:
          pattern: blob-*
          path: all-blob-reports
          merge-multiple: true
      - run: npx playwright merge-reports --reporter=html,junit ./all-blob-reports
      - uses: actions/upload-artifact@v4
        with: { name: playwright-report, path: playwright-report, retention-days: 14 }
```

Other CI systems follow the same shape: pass `--shard=<index>/<total>` from their
parallel-job variables, upload each shard's `blob-report/` even on failure, and merge in a
job that runs after every shard, pass or fail.

## Reporters

- `html` for people, `junit` (with `outputFile` or `PLAYWRIGHT_JUNIT_OUTPUT_NAME`) or `json`
  for dashboards and test management, `github` for annotations on the pull request.
- With shards, each shard writes `blob`; `merge-reports` produces the rest.
- Attach context with `testInfo.attach` (request ids, generated data) so the report alone
  explains a failure.

## Flaky and quarantined tests

- Report "passed on retry" separately and trend it. `--fail-on-flaky-tests` fails the run
  on any flaky result, for teams that want that bar.
- Quarantine through a tag and `grepInvert` in the blocking job, with an owner and a date,
  never by deleting or skipping in place. Run the quarantined tag in a separate
  non-blocking job, so a fix is noticed and a rotting test is seen.
- The triage procedure for a flaky test is in the `test-design` skill
  (`references/flaky-tests.md`), if installed, or the repository's docs.

## Fast feedback

- `--only-changed=origin/<base>` on pull requests for a quick signal; it needs the git
  history (`fetch-depth: 0` in the checkout). It follows the test files' imports only, so a
  change to the application or a data file selects nothing: the full suite still runs on
  merge.
- A small critical-path tier runs first and on every deploy; cross-browser and device runs
  use that tier, not the full suite.
- `--last-failed` is for local reruns while fixing: a fresh CI runner has no last run.

## Gotchas

- **Visual snapshots depend on the operating system.** Screenshots made on a Mac fail on
  Linux CI, and fonts differ between images. Generate and update snapshots inside the same
  image CI uses (`docker run` with that tag), never on a laptop.
- **Chromium crashes in a container** without `--ipc=host` (or a larger `/dev/shm`).
- **Caching the browser folder** rarely helps: Playwright's docs note the restore takes
  about as long as the download. Install only the browsers the projects use.
- **CI machines are slower.** A test that times out only in CI needs a web-first wait on
  the real condition, not a longer `timeout`.
- **Artifacts hold secrets.** Traces contain cookies, tokens and request bodies. Never upload
  saved sign-in state, keep retention short, and remember who can download artifacts from
  pull requests.
- **Data collides across shards and reruns.** Each shard is a separate process with its own
  workers: unique data per test matters more in CI (see `test-data`, if installed).
- **The first run after a deploy is cold.** A health check or warm-up step before the tests
  beats a longer first-test timeout.

## Procedure: set up CI for a suite

1. Pin the image (or the browser install) to `@playwright/test`, and run `npm ci`.
2. Apply the config above: `forbidOnly`, CI-only retries, workers, trace settings, pinned
   timezone and locale, and the production guard.
3. Start the application (`webServer`) or point `BASE_URL` at a test environment, with a
   health check first.
4. Shard when one job is too slow, with `fail-fast: false`, blob uploads on every outcome,
   and one merge job.
5. Upload the merged HTML report and `test-results/` with a short retention.
6. Add the pull-request fast path and, if the suite has one, the non-blocking quarantine job.

## Procedure: a test passes locally and fails in CI

1. Download the report and `test-results/`. Open the trace with
   `npx playwright show-trace <trace.zip>` and the report with `npx playwright show-report`.
2. Read the failing step, the network tab and the console. Note the worker and shard.
3. Check the usual differences in order: operating system and snapshots, speed, timezone
   and locale, data shared across shards, missing secrets or environment variables, and the
   target environment's health.
4. Reproduce in the same image: `docker run --rm --ipc=host -v "$PWD":/work -w /work
   mcr.microsoft.com/playwright:v<version>-<distro> npx playwright test <file> --workers=<CI value>`.
5. Then repeat it with retries off (`--repeat-each` with `--retries=0`; the commands are in
   `test-design`, if installed) until you have a failing rate, not one run.

## Review checklist

- [ ] The image or browser install matches the pinned `@playwright/test` version.
- [ ] Retries are CI-only and few; flaky results are reported, not hidden.
- [ ] Trace settings record with the retry count in use.
- [ ] Reports upload on every outcome (`!cancelled()`), with a short retention.
- [ ] Shards use `fail-fast: false` and merge into one report.
- [ ] Snapshots are generated in the CI image.
- [ ] The target is explicit, healthy before the run, and cannot be production.
- [ ] Quarantined tests still run in a non-blocking job.
