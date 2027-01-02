---
description: >
  Phased flow, step 4 of 5: run the feature's pending tasks, one writer at a
  time, and record each writer's evidence in the task list.
argument-hint: '<feature-slug> [T001 T002 ...]'
disable-model-invocation: true
context: fork
---

# Implement tasks

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

This is step 4 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It reads `{featureTasks}/<feature>.md` and hands each `pending` or `reopened` task to its writer.

You are the orchestrator, not a writer. You MUST NOT write a test, page object, fixture or mock yourself, and you MUST NOT spawn `playwright-test-planner` or `playwright-test-reviewer`. You MUST NOT add, rewrite or approve a `####` block, or change `Oracle:`, steps or expected results. The only files you edit are the task list and `{workflowLedger}`. Do not commit or push.

Read and follow the `{conventionsSkill}` skill and the `{environmentsSkill}` skill.

## 1. Argument and task list

The first word of `$ARGUMENTS` is the feature slug. The rest, when present, is the task ids to run; otherwise run every `pending` and `reopened` task in list order.

If `{featureTasks}/<slug>.md` is missing, stop and direct the user to `/test-tasks <slug>`.

Before each task, run `{agentic} status <slug> --json` again: the scenario's `set` must still be `approved`. If not, mark the task `skipped` with the reason and continue. Never implement a block that is not approved, whatever the task list says.

## 2. Preflight

Run each command in `project.preflight`, in order, and check the health conditions in `{environmentsSkill}`. The writers need the live application; the generator also needs the `playwright-test` MCP server.

If a check fails, mark the tasks `blocked` with the command and its result, and stop. Do not reclassify an environment failure as an application defect.

## 3. Run each task

One task at a time. Wait for the writer to finish before the next.

Spawn the writer the task names. Pass the slug, the exact `####` title, `{specFile}`, any `reopened` finding, and the instruction to implement only that block: add the test, leave the spec as it is, and report the red run, `{specCheck}`, and `--repeat-each` for `project.repeatEach`.

Then update the task in the task list:

- `done`, with an entry under `## Evidence`: files changed, and the red run, `{specCheck}` and repeat run results the writer actually reported. A missing result is written `unverified`, never `passed`.
- `recommended`: the writer found the block below {acceptanceTier}. Record its recommendation for `{appRepository}`.
- `held`: the application disagrees with the spec. Record expected and observed behaviour. Run `{agentic} hold <slug> <id> --reason "<observed behaviour>"`. Do not start a repair, and change nothing else in the spec.
- `blocked`: an environment failure. Stop the tasks that depend on it.

A UI test failure that happens on every run may go to `playwright-test-investigator` once. If its class is `test`, give the diagnosis to `playwright-test-generator`, with the assertion preserved. An API test failure goes back to `playwright-api-tester`. An intermittent failure stops for a separate yes from the user before `playwright-test-investigator` measures it. Never add `test.skip`, `test.fixme`, `test.only` or `@quarantine`.

Tick the task's checkbox only when it is `done`.

## 4. Report and stop

Report each task run: status, writer, files, red run, `{specCheck}`, repeat run (`unverified` where a result is missing). Report held tasks as expected versus observed, and tasks not run and why.

Next step: `/test-validate <slug>`. Do not claim the feature is covered; validation decides that.

**One approved task, one writer, its own evidence. An application defect is held, not healed.**
