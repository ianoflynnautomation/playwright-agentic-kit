# Acceptance spec: <Feature>

<!--
Copy this file to {featureSpecs}/<feature>.md and delete these comments.
Steps, expected results and Why are the behaviour a product owner can read.
The Test design line is for the generator. Keep selectors, test ids, URLs,
status codes and field names out of the steps.
Add a title under ## Scenarios only in the change that adds its test.
spec:check requires Covers and Oracle on every block. Covers is the
requirement issue. See the templates README in `{specTemplates}`.
-->

**App spec**: `{appSpecs}/features/<feature>.md`
**Requirements**: `<requirements project>` · epic `&<n>`
**Slice**: `{featureTests}/<feature>/` · <page objects> · <API client>
**Seeded**: <the feature's seeded-data module>
**Agent seed**: `{seedSpec}`
**Status**: living · **Reconciled**: YYYY-MM-DD

<One or two sentences: what a visitor can do, and which behaviours this suite does not re-prove because the app repo owns them.>

## Coverage

<!-- One row per requirement issue in the project named above. Criterion is that issue's id. Never the epic. "Owned by" is scenario numbers, or "App repo". spec-check reads this table into specCheck.coverage when that path is set. -->

| Criterion | Owned by    |
| --------- | ----------- |
| `#142`    | UI 1, API 1 |
| `#148`    | App repo    |

## Scenarios

<!--
Numbered titles are the Playwright test titles, in file order.
A trailing (`@tag`) notes a tag from the suite's own scheme (for example a critical-path tag).
A data-driven title uses one <placeholder> per ${} in the test.
-->

### UI

1. visitor should see the <thing> list when opening <Feature> (`@smoke`) · `#142`

### API

1. client should receive each published <thing> with its details (`@smoke`) · `#142`

## Constraints

- <A rule every scenario obeys, in visitor language.>

## Open questions

<!-- Optional. /test-specify and /test-plan add questions here; a criterion stays out of planning while a question names it. -->

- Q1 (open): <what is unclear> · Source: <path or id> · Asked: YYYY-MM-DD

## Clarifications

<!-- Optional. /test-plan records the user's answers here, in their words. Part of the specification. -->

### Session YYYY-MM-DD

- Q1: <question> → A: <answer>

## Planned

<!--
One #### block per scenario. Keep the block after the test exists.
`/cover-spec` or `/test-tasks` adds `- Status: approved` as the last bullet when the user accepts it.
`/resume-spec` and `/test-implement` implement a block with that line and no test yet.
Group blocks under a ### heading when they share setup, and write that setup once.
-->

#### <actor> should <outcome> when <context>

- Covers: `#142`
- Oracle: <the seeded record, a rule in the app spec, or a fixed mock body. Never the app's own calculation.>
- Steps:
  1. When a visitor opens <Feature>
  2. And the visitor <does one thing>
- Expected results:
  - Then <one observable outcome>
- Why: <One sentence: what breaks for the visitor, and why no other test would catch it.>

Test design: UI · <tags> · `SEEDED_*` · not mocked · default seed

## Held for a product decision

- `<title>` · Question: <what must be decided> · Asked: YYYY-MM-DD · Owner: <who answers>

## Rejected

- `<what to prove>` · <lower tier> · `#142` · `OrderRepositoryIT` · Why not `{acceptanceTier}`: <one sentence>

## Findings

- **F1 (open, app repo #<n>)**: <one line in visitor language>. Source: `{explorationReports}/<report>.md`.
