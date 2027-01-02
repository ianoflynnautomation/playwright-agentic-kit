# Spec templates

Copy a template, fill it, and delete the HTML comments. The agents read these files as they are, from `{specTemplates}` in the repository that uses the kit. There is one filled block below. Copy the template, not an existing spec: older specs may predate this shape.

| Template                                   | Produces                                | Written by                        |
| ------------------------------------------ | --------------------------------------- | --------------------------------- |
| [`feature-spec.md`](feature-spec.md)       | `{specFile}`                            | You, or `playwright-test-planner` |
| [`mutation-report.md`](mutation-report.md) | `{mutationReports}/<date>-<feature>.md` | `playwright-test-investigator`    |

## The contract

A feature spec is the visitor-observable behaviour and the index of the tests that prove it.

- Every scenario has an id and a title: `UI-14 · shopper should pay`. The id never changes and is never reused, so a withdrawn scenario keeps its line (`- UI-9 withdrawn YYYY-MM-DD: "title" (why)`). The prefix is usually the layer.
- The title, without the id, is the Playwright `test()` title. That links the two.
- A `####` block under `## Planned` with no test is work not yet done. Keep the block after the test exists. The investigator and the reviewer read it.
- A line under `## Scenarios` (`- UI-14 · title · #142`) is an optional index entry. List a title only when its test exists.
- `Covers:` is the requirement id, in the form `specCheck.requirementId` sets (by default an issue number such as `#142`), or `none` with the reason. A parent epic or feature, in your tracker's own syntax, stays on the **Requirements** line. Never cite an epic, and never invent an id.
- `Oracle:` says where the expected value comes from, independently of the app. The seeded record, a rule in the app spec, or a fixed mock body. A calculation shared with the app is not an oracle. For example, if the app multiplies a per-day price by the number of days and still labels it per day, a mapper that does the same multiplication passes too.
- `Steps:` are the actions. `Expected results:` are the observations, one per bullet. Word them as the repository's scenario-style skill (`practices.scenarioStyle`) says; the examples here use Given/When/Then. With `specCheck.stepAgreement` `strict`, each line is one `test.step`. Three to six steps.
- `Why:` is one sentence of visitor risk.
- `Test design:` is one line for the generator: layer, tags, data, mock, seed. An older block may say `Layer:` instead. Selectors and pixel tolerances stay there, or in the page object.

Issue numbers in a new spec may be placeholders until the issues exist. Replace a placeholder with the real issue id when the issue exists.

## A filled block

```markdown
#### UI-3 · visitor should find a product by part of its name

- Covers: `#142`
- Oracle: the seeded product's name. The search term is that product's seeded partial name.
- Steps:
  1. When a visitor opens Products
  2. And the visitor searches for part of that product's name
- Expected results:
  - Then only that product is listed
- Why: a search that returns the wrong product, or more than one, is invisible to the full-name scenario.

Test design: UI · <tags> · `SEEDED_*_PARTIAL_NAME` · not mocked · default seed
```

## Lifecycle of a scenario

```text
exploration report (candidate)  ──┐
Requirement issue               ──┼──▶  ## Planned block  ──▶  approval  ──▶  test
risk the planner found          ──┘           │
                                              ├──▶  ## Held (product question open)
                                              └──▶  ## Rejected (with the reason)
```

- **Planned.** The block exists, with no approval. The planner writes this and stops.
- **Approved.** `{agentic} approve` recorded a hash of the title, `Covers:`, oracle, steps and expected results in `paths.approvals`. `/cover-spec` and `/test-tasks` run it when the user accepts the scenario. Editing any of those parts ends the approval; editing `Why:` or `Test design:` does not. `/resume-spec` implements approved blocks that still have no test.
- **Implemented.** The generator, the API tester, or you add the test. The block stays.
- **Held for a product decision.** Listed under `## Held`. Name the question and the owner. Do not implement it.
- **Held by an application defect.** `{agentic} hold` wrote `- Status: held · <why>` in the block. Its test may exist and fail. After the fix, prove it red with the assertion broken on purpose, prove it green, then run `{agentic} release`.
- **Rejected.** Say why, so the next planner does not propose it again.

That is the life of one block. The full loop (plan, approve, implement, review) is the `cover-spec` command. `resume-spec` is the same implementation and review for blocks already marked approved.

## What `spec:check` fails on

`{specCheck}` (run it in pre-commit and CI) fails when:

- a `test()` title is in no spec, a title under `## Scenarios` has no test, a test file (`specCheck.testFile`) has no spec, or `// spec:` names the wrong file
- a `####` block has no `Covers:` or `Oracle:`, or `Covers:` is not a requirement id (`specCheck.requirementId`) or `none`
- an expected result is a visitor action (`goes`, `searches`, `filters`, `chooses`, and the same class of verb)
- a block and a test both exist and their step titles differ
- a scenario has no id, two scenarios share one, or a scenario has one id in the list and another on its block
- a block that has a test has no approval, or was edited after it was approved
- an approval has no block

A listed scenario with no block is grandfathered. New scenarios get a block first. The reviewer rejects a changed test that has no block.

The reviewer, not the script, judges oracle quality, declarative wording, and whether the scenario belongs in `{acceptanceTier}`. A lower-tier rule is a recommendation for `{appRepository}`.

## The coverage file

When `specCheck.coverage` is a repo-relative path, `{specCheck}` writes that JSON file on every run, including a run that exits 1. The default is `null`, which writes nothing. `--coverage <path>` overrides the config. `--no-coverage` skips the write. `--feature` filters the problem report only: the file still lists every feature, so one feature does not replace the map. The file is `JSON.stringify` output. Ignore that path in the repository's formatter so a later format run does not rewrite it.

Version 1. Each feature lists the rows of its `## Coverage` table, the scenarios that cite each requirement (a listed `· #id` note, or a block `Covers:`), and the test file when a `test()` uses that title. A row whose "Owned by" cell names the app repository (`App repo` or `application repository`) is recorded and is not a gap. A block with `Covers: none` is recorded under `none` and is not a requirement with no scenario.

Gaps in the file:

- `requirement-without-scenario`: this spec lists a requirement it owns, and no scenario cites it.
- `scenario-without-test`: a scenario has no `test()` yet. The state is `planned`, `approved`, or `numbered-without-test`.
- `test-without-scenario`: a `test()` title is not a scenario.

A scenario with no test is a gap in the file. It does not, by itself, make `{specCheck}` fail. A listed title with no test still fails the check.

## Rules that keep a spec honest

1. **Titles are the contract.** One observable behaviour of one actor, in the form the scenario-style skill gives (for example `<actor> should <outcome> [when <context>]`). A data-driven title writes `<value>` in the spec for each `${}` in the test.
2. **Steps are declarative.** No selectors, test ids, URLs, status codes or field names. The repository's scenario-style skill is the wording reference.
3. **Name the oracle.** "The seeded record and the spec's rule" is an oracle. A mapper that repeats the app's formula is not.
4. **`{acceptanceTier}` only.** This suite adds acceptance against the running app. A lower-tier rule is a recommendation for `{appRepository}`, under `## Rejected`, in the line the pyramid rule in `{conventionsSkill}` gives. Inside `{acceptanceTier}`, a UI scenario does not re-prove an API acceptance scenario. The visitor sees the result once.
5. **Mock only what cannot be seeded.** Empty, error, multi-page and snapshot states. Say so on `Test design`.
6. **A finding is evidence, not a scenario.** Link it from `## Findings`. Do not encode a bug as the expected result.
7. **Rename or delete a test in the same change as its title.** If the test is synced to a test-management tool, that integration's skill says how to keep the case history.
