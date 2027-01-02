---
name: playwright-authentication
description: >-
  Sign-in for Playwright suites: setup projects and storage state, one account per worker,
  several roles in one test, SSO and MFA, expired sessions. Use when a test must sign in,
  switch role, or fails with a login page or 401.
metadata:
  author: ianoflynnautomation
---

# Authentication in Playwright tests

Sign in once, reuse the session, and test the login page in one place. The repository's
own docs and local skills win on accounts, identity providers and secrets. Read them first.

## Critical rules

1. **Only the login feature's tests use the login page.** Every other test starts signed in.
2. **Storage state is a credential.** Keep it in a gitignored folder (often `.auth/`, or
   wherever the repository's config points). Never read, print, attach or commit it.
3. **Credentials come from the environment or a secret store,** for test accounts only. Never
   use a real person's account.
4. **One account per worker when tests change account data.** A shared account is safe only
   for tests that read.
5. **Never automate around a security control in production.** Ask for a test tenant or a
   test-only sign-in path.

## Choose a method

| Situation                                   | Use                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| One role, tests only read                   | A setup project that saves one storage-state file                      |
| Tests change the account (basket, settings) | A worker-scoped fixture with one account per `workerInfo.parallelIndex` |
| Two roles act in the same test              | One browser context per role, each from its own storage state          |
| The application has a token endpoint        | Sign in through `request`, then save `request.storageState()`          |
| Tokens live in `sessionStorage`             | An init script that restores them. Storage state does not include them |
| Tokens live in IndexedDB                    | `storageState({ path, indexedDB: true })`                              |
| A signed-out visitor                        | `test.use({ storageState: { cookies: [], origins: [] } })`             |
| HTTP basic auth in front of the app (staging) | `httpCredentials` in the project's `use`, from the environment       |
| API-only tests                              | A token or state in an API fixture; see the `playwright-api-testing` skill |

## Setup project

Two halves: the setup file signs in and saves the state, and the config makes the browser
projects depend on it and load it. Agents often write the first and forget the second.

```ts
// playwright.config.ts
projects: [
  { name: 'setup', testMatch: /auth\.setup\.ts/ },
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'], storageState: '.auth/shopper.json' },
    dependencies: ['setup'],
  },
],
```

```ts
// auth.setup.ts
setup('sign in as a shopper', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(env.shopperEmail);       // the suite's typed env module
  await page.getByLabel('Password').fill(env.shopperPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Account' })).toBeVisible();
  await page.context().storageState({ path: '.auth/shopper.json' });
});
```

Wait for something only a signed-in user sees before you save. Saving straight after the
click can store a half-finished session, and every later test then fails. Read
credentials from one typed module that fails fast on a missing variable, never
`process.env.X!` scattered through setup files.

## Two roles in one test

```ts
test('approver should see a request as soon as it is submitted', async ({ requesterPage, approverPage }) => {
  await test.step('When a requester submits a request', () => requesterPage.submit(newRequest));
  await test.step('Then the approver sees it', () => approverPage.expectRequest(newRequest));
});
```

Each fixture opens `browser.newContext({ storageState })` and closes it after `use()`. Do not
sign out and in again inside a test: it is slow, and it ends the session other tests share.

## SSO and MFA

- Prefer a test identity provider or a tenant that allows a non-interactive sign-in for
  test accounts.
- When the real provider is required, sign in once in the setup project. Its pages change
  without notice, so keep those locators in one file.
- For time-based codes, generate the code from the test account's secret. Wait for the next
  code when the current one was already used, because most providers refuse a repeat.
- Push approval, passkeys on a phone and CAPTCHA cannot be automated reliably. Ask the
  owner to exempt the test accounts. Do not add a manual step.

## Expired and missing sessions

- A test that lands on the login page usually means an expired or missing state file, not a
  broken page. Treat it as an environment problem, not a product bug, and check the setup
  project first: did it run (`dependencies`), and did it wait before saving?
- Save the state in every CI run. A state file kept from an earlier run expires.
- Test expiry on purpose, in one test: clear the cookies, act, and assert that the user
  returns to the same page after signing in.

## Review checklist

- [ ] No test outside the login feature fills in the login form.
- [ ] The state folder is gitignored, and no artefact contains it.
- [ ] Tests that change an account have one account per worker.
- [ ] The setup waits for a signed-in signal before it saves.
- [ ] Browser projects list the setup project in `dependencies` and load its `storageState`.
- [ ] A role check covers what the role may do and one thing it may not.
