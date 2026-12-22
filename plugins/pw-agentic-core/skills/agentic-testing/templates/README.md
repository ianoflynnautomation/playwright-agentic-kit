# Spec templates

Copy a template, fill it, and delete the HTML comments. The agents read these files as they are, from `{specTemplates}` in the repository that uses the kit. There is one filled block below. Do not copy a living feature spec as the pattern. Several of them predate this shape.

| Template                                         | Produces                                   | Written by                              |
| ------------------------------------------------ | ------------------------------------------ | --------------------------------------- |
| [`feature-spec.md`](feature-spec.md)             | `{featureSpecs}/<feature>.md`              | You, or `playwright-test-planner`       |
| [`exploration-report.md`](exploration-report.md) | `{explorationReports}/<date>-<charter>.md` | `playwright-exploratory-tester`, or you |
| [`mutation-report.md`](mutation-report.md)       | `{mutationReports}/<date>-<feature>.md`    | `playwright-mutation-auditor`           |

`exploration-report.md` is a symlink to the exploratory-testing skill, so there is one copy.

## The contract

A feature spec is the visitor-observable behaviour and the index of the tests that prove it.

- The numbered titles under `## Scenarios` are the Playwright `test()` titles. A title is listed only when its test exists, in that same change.
- A `####` block under `## Planned` with no numbered title is work not yet done. Keep the block after the test exists. The healer and the reviewer read it.
- `Covers:` is the requirement issue (`#142` in your requirements tracker), or `none` with the reason. The epic (`&<n>`) stays on the **Requirements** line. Never cite an epic, and never invent an id.
- `Oracle:` says where the expected value comes from, independently of the app. The seeded record, a rule in the app spec, or a fixed mock body. A calculation shared with the app is not an oracle. For example, if the app multiplies a per-day price by the number of days and still labels it per day, a mapper that does the same multiplication passes too.
- `Steps:` are the actions. `Expected results:` are the observations, one per bullet. Word them as the repository's scenario-style skill (`practices.scenarioStyle`) says; the examples here use Given/When/Then. With `specCheck.stepAgreement` `strict`, each line is one `test.step`. Three to six steps.
- `Why:` is one sentence of visitor risk.
- `Test design:` is one line for the generator: layer, tags, data, mock, seed. An older block may say `Layer:` instead. Selectors and pixel tolerances stay there, or in the page object.

Issue numbers in a new spec may be placeholders until the issues exist. Replace a placeholder with the real issue id when the issue exists.

## A filled block

```markdown
#### visitor should find a product by part of its name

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
Requirement issue               ──┼──▶  ## Planned block  ──▶  numbered title + test
risk the planner found          ──┘           │
                                              ├──▶  ## Held (product question open)
                                              └──▶  ## Rejected (with the reason)
```

- **Planned.** The block exists. The title is not in the numbered list. The planner writes this and stops.
- **Approved.** The block has `- Status: approved` as its last bullet. `/cover-spec` writes that line when the user accepts the scenario. `/resume-spec` implements approved blocks that still have no numbered title and no test. A block with no `Status:` line is still only proposed.
- **Implemented.** The generator, the API tester, or you add the test and the numbered title together. The block stays.
- **Held.** A product decision is required. Name the question and the owner. Do not implement it.
- **Rejected.** Say why, so the next planner does not propose it again.

That is the life of one block. The full loop (plan, approve, implement, review) is the `cover-spec` command. `resume-spec` is the same implementation and review for blocks already marked approved.

## What `spec:check` fails on

`{specCheck}` (run it in pre-commit and CI) fails when:

- a numbered title and a `test()` title differ, a `*.spec.ts` has no spec, or `// spec:` names the wrong file
- a `####` block has no `Covers:` or `Oracle:`, or `Covers:` is not an issue id (`#142`) or `none`
- an expected result is a visitor action (`goes`, `searches`, `filters`, `chooses`, and the same class of verb)
- a block and a test both exist and their step titles differ

A numbered scenario with no block is grandfathered. New scenarios get a block first. The reviewer rejects a changed test that has no block.

The reviewer, not the script, judges oracle quality, declarative wording, and whether the scenario belongs in `{acceptanceTier}`. A lower-tier rule is a recommendation for `{appRepository}`.

## The coverage file

When `specCheck.coverage` is a repo-relative path, `{specCheck}` writes that JSON file on every run, including a run that exits 1. The default is `null`, which writes nothing. `--coverage <path>` overrides the config. `--no-coverage` skips the write. `--feature` filters the problem report only: the file still lists every feature, so one feature does not replace the map. The file is `JSON.stringify` output. Ignore that path in the repository's formatter so a later format run does not rewrite it.

Version 1. Each feature lists the rows of its `## Coverage` table, the scenarios that cite each requirement (a numbered `· #id` note, or a block `Covers:`), and the test file when a `test()` uses that title. A row whose "Owned by" cell names the app repository (`App repo` or `application repository`) is recorded and is not a gap. A block with `Covers: none` is recorded under `none` and is not a requirement with no scenario.

Gaps in the file:

- `requirement-without-scenario`: this spec lists a requirement it owns, and no scenario cites it.
- `scenario-without-test`: a scenario has no `test()` yet. The state is `planned`, `approved`, or `numbered-without-test`.
- `test-without-scenario`: a `test()` title is not a scenario.

A scenario with no test is a gap in the file. It does not, by itself, make `{specCheck}` fail. A numbered title with no test still fails the check, as before.

## Rules that keep a spec honest

1. **Titles are the contract.** One observable behaviour of one actor, in the form the scenario-style skill gives (for example `<actor> should <outcome> [when <context>]`). A data-driven title writes `<value>` in the spec for each `${}` in the test.
2. **Steps are declarative.** No selectors, test ids, URLs, status codes or field names. The repository's scenario-style skill is the wording reference.
3. **Name the oracle.** "The seeded record and the spec's rule" is an oracle. A mapper that repeats the app's formula is not.
4. **`{acceptanceTier}` only.** This suite adds acceptance against the running app. A lower-tier rule is a recommendation for `{appRepository}`, under `## Rejected`, in the line the pyramid rule in `{conventionsSkill}` gives. Inside `{acceptanceTier}`, a UI scenario does not re-prove an API acceptance scenario. The visitor sees the result once.
5. **Mock only what cannot be seeded.** Empty, error, multi-page and snapshot states. Say so on `Test design`.
6. **A finding is evidence, not a scenario.** Link it from `## Findings`. Do not encode a bug as the expected result.
7. **Rename or delete a test in the same change as its title.** If the test is synced to a test-management tool, that integration's skill says how to keep the case history.
