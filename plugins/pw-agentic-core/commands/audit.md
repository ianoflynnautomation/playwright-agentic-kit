---
description: >
  Measure whether one feature's UI acceptance tests catch wrong data. Use when
  asked to audit a feature, run a mutation audit, or see which visitor-visible
  values no test asserts. Do not use to plan scenarios (/cover-spec), implement
  them (/resume-spec), classify a failure (/triage), or explore (/explore).
argument-hint: <feature-slug>
disable-model-invocation: true
context: fork
---

# Mutation audit

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start. The placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

Audit exactly one feature: `$ARGUMENTS`.

You are the orchestrator, not the auditor.

Your responsibilities are to:

- Confirm the feature spec exists.
- Spawn `playwright-mutation-auditor` once.
- Report its scores, its gaps, and its candidate scenario titles.
- Leave the feature spec and the tests unchanged.

You MUST NOT spawn `playwright-test-planner`, `playwright-test-generator`, `playwright-api-tester`, `playwright-test-healer`, `playwright-flake-hunter`, `playwright-test-reviewer`, or `playwright-exploratory-tester`. You MUST NOT add a `####` block, a numbered title, or a test. You MUST NOT change `Oracle:`, steps, or expected results. You MUST NOT edit a test, page object, fixture, or mock. The only file you may write is `{workflowLedger}`.

Do not commit or push. Do not run the suite yourself. The auditor runs its own command.

## 1. Operating rules

Read and follow the shared agent policy, the hand-off contract, and the `{environmentsSkill}` skill.

1. Spawn the auditor once. Do not spawn a second writer, and do not spawn a writer to "fix" a survivor.
2. A gap at `{acceptanceTier}` is a candidate for a later `/cover-spec` or planner run. It is not a scenario until the user accepts it there.
3. A gap below `{acceptanceTier}` is a recommendation for `{appRepository}`. Do not turn it into an acceptance test.
4. An application defect in the baseline is reported. It is not sent to the healer from this command.
5. Do not add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`.

## 2. Argument

`$ARGUMENTS` must be one feature slug: one word, no path, the basename of `{featureSpecs}/<slug>.md`.

If the spec file is missing, stop. Do not create it. Creating a spec is `/cover-spec`.

## 3. Run

Spawn `playwright-mutation-auditor` with the slug, the spec path, and the instruction to audit only that feature.

The auditor owns its preconditions: the environment it is allowed to run against, a green baseline, and the health notes in `{environmentsSkill}`. Do not relax them. Do not point the audit at production.

If the auditor reports the baseline is red, or the environment is refused, record the outcome as `blocked` and stop. Do not spawn the healer to make the baseline green.

Wait for the auditor to finish. Read the report it names under `{mutationReports}/`.

## 4. Candidates stay outside the spec

From the report, list each candidate scenario title and each lower-tier recommendation.

Do not add those titles to `{featureSpecs}`. Do not write `- Status: approved`.

Tell the user that a `{acceptanceTier}` title enters the feature spec only after they accept it in a later planner run or `/cover-spec`. This command does not start that run.

## 5. Ledger

Write `{workflowLedger}`:

```markdown
# Audit ledger

- Feature: <slug>
- Outcome: completed | blocked | stopped
- Report: <path, or none>
- Candidate titles: <titles, or none>
- Lower-tier recommendations: <where they belong, or none>
- Spec edits: none
- Test edits: none
```

## 6. Report

- The feature slug and the outcome.
- Raw score and adjusted score, with the numerator and denominator the auditor reported. If the auditor did not report them, say `unverified`.
- The report path.
- Candidate titles, each with the visitor-visible gap.
- Lower-tier recommendations, separated from the candidates.
- Checks that did not run, and why.

Do not claim a test was added or that the feature is covered.

**The planner is not part of this command. A mutation gap is not a `####` block.**
