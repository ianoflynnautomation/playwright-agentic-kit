---
description: >
  Measure whether one feature's UI acceptance tests catch wrong data. Use when
  asked to audit a feature, run a mutation audit, or see which user-visible
  values no test asserts. Do not use to plan scenarios (/cover-spec), implement
  them (/resume-spec), classify a failure (/triage).
argument-hint: <feature-slug>
disable-model-invocation: true
context: fork
---

# Mutation audit

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

Audit exactly one feature: `$ARGUMENTS`.

You are the orchestrator. You do not run or triage the audit yourself.

Your responsibilities are to:

- Confirm the feature spec exists.
- Spawn `playwright-test-investigator` once, with the `mutation-audit` skill as its task.
- Report its scores, its gaps, and its candidate scenario titles.
- Leave the feature spec and the tests unchanged.

Spawn no other agent. You MUST NOT add a `####` block, a scenario title, or a test. You MUST NOT change `Oracle:`, steps, or expected results. You MUST NOT edit a test, page object, fixture, or mock. The only file you may write is `{workflowLedger}`.

Do not commit or push. Do not run the suite yourself. The investigator runs the audit command.

## 1. Operating rules

Read and follow the `{environmentsSkill}` skill.

1. Spawn the investigator once. Do not spawn a writer to "fix" a survivor.
2. A gap at `{acceptanceTier}` is a candidate for a later `/cover-spec` or planner run. It is not a scenario until the user accepts it there.
3. A gap below `{acceptanceTier}` is a recommendation for `{appRepository}`. Do not turn it into an acceptance test.
4. An application defect in the baseline is reported. It is not repaired from this command.
5. Do not add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`.

## 2. Argument

`$ARGUMENTS` must be one feature slug: one word, no path, the `{feature}` in `{specFile}`.

If the spec file is missing, stop. Do not create it. Creating a spec is `/cover-spec`.

## 3. Run

Spawn `playwright-test-investigator` with the slug, the spec path, and the instruction to follow the `mutation-audit` skill for that feature only.

The skill owns the preconditions: the environment it is allowed to run against, a green baseline, and the health notes in `{environmentsSkill}`. Do not relax them. Do not point the audit at production.

If the investigator reports that the baseline is red, or the environment is refused, record the outcome as `blocked` and stop. A red baseline goes to `/triage`.

Wait for it to finish. Read the report it names under `{mutationReports}/`.

## 4. Candidates stay outside the spec

From the report, list each candidate scenario title and each lower-tier recommendation.

Do not add those titles to `{featureSpecs}`. Do not run `{agentic} approve`.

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
- Raw score and adjusted score, with the numerator and denominator the investigator reported. If it did not report them, say `unverified`.
- The report path.
- Candidate titles, each with the user-visible gap.
- Lower-tier recommendations, separated from the candidates.
- Checks that did not run, and why.

Do not claim a test was added or that the feature is covered.

**The planner is not part of this command. A mutation gap is not a `####` block.**
