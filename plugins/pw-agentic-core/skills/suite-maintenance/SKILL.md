---
name: suite-maintenance
description: >-
  Keeping a Playwright suite healthy over time: organising it with tags, annotations and
  projects; upgrading Playwright and its browsers; migrating tests from Cypress or Selenium;
  finding slow, duplicate, always-quarantined or never-failing tests; refactoring page
  objects safely. Use when upgrading Playwright, migrating a suite, reorganising or pruning
  tests, or reviewing the suite's health.
---

# Suite maintenance

A suite that isn't maintained slows down, fills with tests nobody trusts, and falls behind
the browsers it runs on. These procedures keep it small, fast and believable. The
repository's own docs win on its tags, folders and tools.

## Critical rules

1. **Change one thing at a time.** An upgrade, a migration and a refactor in one change make
   a failure impossible to attribute.
2. **Count before and after.** `npx playwright test --list` gives the number of tests per
   project. A refactor that changes the count without meaning to has lost or duplicated
   tests.
3. **A moved or rewritten test is new until it has been seen failing.** Prove it can fail
   (break the assertion once), as for any new test.
4. **Delete with evidence.** A test is removed because another covers the same behaviour,
   the behaviour is gone, or it never fails (see mutation testing), never because it is
   inconvenient.

## Organising the suite

```ts
test('shopper should see the refund total', { tag: ['@smoke', '@orders'] }, async ({ page }) => {
  // …
});

test.describe('checkout', { tag: '@critical' }, () => {
  test('…', { annotation: { type: 'issue', description: 'https://tracker.example/ORD-12' } }, async () => {});
});
```

- Run by tag: `--grep @smoke`, exclude with `--grep-invert @slow`, or set `grep` per
  project in config.
- Keep tags few and documented: a tier (`@smoke`, `@critical`), an area, and the
  cross-browser or device sets. A tag nobody filters on is noise.
- Annotations carry links (issue, requirement, owner) into the report without changing the
  title.
- Setup that must run first is a project with `dependencies`, not a `globalSetup` script,
  so it gets traces and fixtures.
- `test.describe.configure({ mode: 'serial' })` hides dependencies between tests. Use it
  only for a flow that truly can't be split, and say why.

## Upgrading Playwright

1. Read the release notes for every version you're skipping: breaking changes, deprecations
   and new browser versions.
2. In one change: bump `@playwright/test` (and `playwright`, `playwright-core` or any
   `@playwright/*` package the repository uses) to the same version, update the lockfile,
   and update the CI image tag or the browser install to match.
3. Run `npx playwright install --with-deps` locally, then the whole suite with retries off,
   in the CI image.
4. Sort the failures: a changed API or behaviour from the notes (fix the test), a real
   rendering change in the new browser (review, then update that snapshot in the CI image),
   or a product defect the new browser exposes (report it).
5. Never update every snapshot in bulk to make an upgrade pass. Review each diff.

Upgrade regularly, a minor version at a time: many small upgrades are cheaper than one
large one, and browsers move every few weeks.

## Migrating from Cypress or Selenium

Translate the intent, not the commands. One feature at a time: write the Playwright tests,
run both suites until the new ones have been seen failing and passing, then delete the old.

| Cypress or Selenium | Playwright |
| --- | --- |
| `cy.get('.btn-primary')`, `By.xpath(…)` | `page.getByRole('button', { name: 'Save' })` |
| `cy.contains('Saved')` | `expect(page.getByText('Saved')).toBeVisible()` |
| `cy.intercept()` + `cy.wait('@alias')` | `page.route()`, and `waitForResponse` created before the action |
| `cy.fixture('order.json')` | `import order from './fixtures/order.json'` |
| `Cypress.Commands.add(…)`, Page Factory | Fixtures and page objects |
| `cy.session()`, a login before each test | A setup project and `storageState` |
| Implicit retries on a chain, explicit waits | Web-first assertions and auto-waiting |
| `cy.clock()` | `page.clock` |
| Groups, categories | Tags and projects |
| A grid of remote browsers | Workers and shards |

- `npx playwright codegen <url>` suggests locators for a page while you rewrite.
- A Selenium test that passes only with a sleep usually has a missing wait condition: find
  it, don't copy the sleep.
- Keep the old test's title, or record the mapping, when titles are linked to requirements
  or a test-management tool.

## Finding tests to fix or remove

| Signal | How to find it | Action |
| --- | --- | --- |
| Slow tests | The JSON or HTML report's durations, slowest first | Move setup to the API, split the test, or move the check to a lower tier |
| Flaky tests | Tests that passed on retry, trended over time | Triage the cause; quarantine with an owner and date only while fixing |
| Always quarantined | The quarantine tag, older than its date | Fix it, or delete it with the reason |
| Duplicates | The same steps and assertions under different titles | Keep the clearest, delete the rest |
| Never fails | Mutation testing, or a test with no assertion on the behaviour in its title | Strengthen it, or delete it |
| Dead helpers | Page-object methods and fixtures with no caller (`rg` for the name) | Delete them |

Report suite health by duration, flaky rate and the causes of recent failures. A count of
tests or a code-coverage percentage says little about whether the suite would catch a defect.

## Refactoring page objects and fixtures

1. Record the test count (`--list`) and run the affected specs once.
2. Make the change: rename, extract a component object, move a locator.
3. Type-check, run the affected specs, and compare the count.
4. When a locator changed, break the page once (or the assertion) to see the test still
   fails for the right reason.
5. Keep test titles unchanged unless renaming is the change; a renamed title loses its
   history in reports and in any tool that links titles.

## Gotchas

- **Packages at different versions** (`@playwright/test` and `playwright`) load two copies
  and fail with confusing errors. Keep every Playwright package at one version.
- **The CI image left behind** after an upgrade fails with "Executable doesn't exist".
- **Snapshots updated on a laptop** after an upgrade fail in CI. Update them in the image.
- **A migrated test that never ran in the old suite** (it was skipped) migrates a false sense
  of coverage. Check the old suite's skips first.
- **Renaming a tag** silently drops tests from every job that filters on it. Search CI
  config for the tag.
- **Deleting a fixture still used through `mergeTests`** fails only in the files that
  import the merged test. Type-check the whole suite.

## Review checklist

- [ ] The change does one thing: an upgrade, a migration or a refactor.
- [ ] The test count before and after is stated, and any difference explained.
- [ ] Every Playwright package and the CI image are at one version.
- [ ] No bulk snapshot update; each changed snapshot was reviewed.
- [ ] Migrated and rewritten tests were seen failing.
- [ ] Deleted tests have a reason: covered elsewhere, behaviour gone, or never fails.
