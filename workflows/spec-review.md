---
emoji: 📋
name: spec-review
description: Review a pull request against the living feature specs and the suite's Playwright rules
on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
    paths: # TEAM: the folders in agentic.config.json (paths.featureSpecs, paths.tests) and your test sources
      - 'tests/**'
      - 'src/**'
      - 'specs/**'
permissions:
  contents: read
  pull-requests: read
  issues: read
  actions: read
engine: claude
strict: true
network:
  allowed: [defaults, github]
tools:
  github:
    mode: gh-proxy
    toolsets: [default]
safe-outputs:
  add-comment:
    max: 1
---

# Spec review (acceptance)

## Task

Review pull request ${{ github.event.pull_request.number }} against this repository's
living feature specs. Read the pull request diff with `gh`.

Read, in this order:

1. `agentic.config.json` at the repository root. Every `{placeholder}` below is one of its
   values; the table is under "Repository configuration" in the shared agent policy
   (`references/policy.md` in the `agentic-testing` skill).
2. `AGENTS.md`, then the shared agent policy.
3. `.github/aw/instructions.md`, if present: this repository's extra review rules.
4. The `{conventionsSkill}` skill and the `{scenarioStyle}` skill, when set.
5. `{featureSpecs}/<feature>.md` for each touched feature, and its tests under
   `{featureTests}/<feature>/`.

## Required effects

Comment once, listing each problem with `file:line`, when:

- A test title does not use `<actor> should <outcome> [when <context>]` domain language.
- A test is added without its scenario in `{featureSpecs}/<feature>.md`, or a listed title
  has no test.
- A scenario's oracle, steps or expected results changed, or a file under `paths.approvals` did.
  Say what changed, so that a person confirms it.
- A `####` block lacks `Covers:` or `Oracle:`, or its steps disagree with the test's
  `test.step` titles.
- An expected value comes from the app's own calculation instead of an independent
  oracle (the seeded record, a rule in the spec, a fixed mock body).
- `waitForTimeout`, a polling loop or a bare `page.goto` for an app route is introduced.
- `route.fulfill` mocks a happy path that should use seeded data.
- An assertion was weakened, or `test.skip`, `test.fixme`, `test.only` or `@quarantine`
  was added.
- The behaviour belongs at a lower tier than `{acceptanceTier}`: say it is a
  recommendation for `{appRepository}`.
- Any rule in `.github/aw/instructions.md` or in a skill listed in `{integrations}` is
  broken.

## No-op

Call `noop` when the pull request is a draft or lint-only, or when the tests and the
feature specs already agree.

Do not approve. Do not edit files. Do not open pull requests against the app repository.
