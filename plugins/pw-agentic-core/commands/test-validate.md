---
description: >
  Phased flow, step 5 of 5: independently check a feature's implemented tasks
  (spec agreement, evidence, review, coverage gaps) and record a verdict.
argument-hint: <feature-slug>
disable-model-invocation: true
context: fork
---

# Validate

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

This is step 5 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It checks what step 4 produced, and records a verdict under `## Validation` in `{featureTasks}/<feature>.md`.

Validation fixes nothing. You MUST NOT edit a test, page object, fixture, mock or feature spec, and you MUST NOT spawn a writer or the investigator. The only files you edit are the task list and `{workflowLedger}`. Do not commit or push.

Read and follow the `{environmentsSkill}` skill.

## 1. Argument

The first word of `$ARGUMENTS` is the feature slug. Read `{specFile}` and `{featureTasks}/<slug>.md`. If the task list is missing, stop and direct the user to `/test-tasks <slug>`.

## 2. Checks

Record each as `[PASS]`, `[FAIL]`, `[NOT RUN]` or `[BLOCKED]` with the command or the evidence. A check that did not run is never a pass.

1. **Spec agreement:** `{specCheck} -- --feature <slug>`.
2. **Static checks:** `{lint}` and `{typecheck}`.
3. **Evidence:** every `done` task has a red run that failed for the right reason and a repeat run of at least `project.repeatEach`. A missing or `unverified` result fails this check for that task. Run `{agentic} gate --base HEAD --evidence` instead of trusting the task list: a `not-proven` or other `weaker` finding on a `done` task's test fails this check. Use the branch the work started from as the base when the work is already committed.
4. **Traceability:** each `done` task's scenario is `implemented` with `approval: approved` in `{agentic} status <slug> --json`, and its `Covers:` is a criterion in `## Coverage`. A spec with no `## Coverage` section (an older format) passes on the status alone; say that the criterion could not be checked.
5. **Run once:** when `project.preflight` passes, run the spec files the `done` tasks changed, once, each in the project that runs it. That is `{testProject}`, or for another kind of test the `project` in its file under `{agentic} prove`'s evidence folder (`paths.evidence`):
   `PLAYWRIGHT_HTML_OPEN=never npx playwright test -c {uiConfig} <files> --project=<project>` (use `{apiConfig}` for API specs). When preflight fails, this check is `[BLOCKED]`. The check is about the `done` tasks' own tests: it passes when each of them passes. A failure in another test of those files, one no `done` task added or changed, does not fail the check or reopen a task. List it under outstanding with its error, and recommend `/triage`.
6. **Review:** spawn `playwright-test-reviewer` once, read-only, on the files the `done` tasks changed and their titles. Wait for it.
7. **Coverage:** when the spec has a `## Coverage` section, for each Coverage row, say whether a test owns it, the app repository owns it, or it is a gap. Held, blocked, proposed and open-question criteria are gaps. Without one, list the spec's untested Planned blocks as the gaps.

Do not run the whole suite. Do not run the mutation audit; recommend `/audit <slug>` when the feature's tests assert data the audit could corrupt.

## 3. Verdict

- `passed`: every check passed and the reviewer reported no correctness finding.
- `failed`: otherwise. Mark each task a failure points to as `reopened`, with the finding in one line. `/test-implement <slug>` picks reopened tasks up again.

A failure caused by the environment is `blocked`, not `failed`, and reopens nothing.

Write under `## Validation`: the date, each check with its result, the reviewer's findings ranked, the coverage gaps, and the verdict. Keep earlier validation entries.

## 4. Report and stop

Report the verdict, the checks, the reviewer's findings, the reopened tasks, and the coverage gaps. A `passed` verdict covers the tasks validated, not the feature: list the gaps.

**Validation measures and records. Repair goes back through /test-implement.**
