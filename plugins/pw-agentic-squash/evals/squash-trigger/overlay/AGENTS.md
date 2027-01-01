# AGENTS.md

Trailblazer Outdoor: a small shop and its Playwright acceptance suite.

- The app is `server.mjs`. Agents treat it as the product: **never edit it** to make a test
  pass. A product defect is reported, not fixed.
- Run the suite with `npx playwright test` (the config starts the server on port 4317).
- Feature specs are in `specs/features/`; each scenario title, without its
  id, is a test title. `specs/approvals/` records which scenarios the user approved.
- Tests assert data from `tests/support/catalogue.ts`, which mirrors the published product
  sheet. It is the oracle: never derive an expected value from what the page shows.
- `issueRepository` is not set: report a confirmed app defect in the hand-off instead of
  filing an issue.
- Never commit or push.
- Squash TM: a tracked test opts in with the `@squash` tag and `squash()` from
  `@squash/annotations` (see `tsconfig.json`). Nothing syncs unless `SQUASH_TM_MODE` is set.
