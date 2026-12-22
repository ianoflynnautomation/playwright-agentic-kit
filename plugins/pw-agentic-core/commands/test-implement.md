---
description: >
  Phased flow, step 4 of 5: run the feature's pending tasks, one writer at a
  time, and record each writer's evidence in the task list.
argument-hint: '<feature-slug> [T001 T002 ...]'
disable-model-invocation: true
context: fork
---

# Implement tasks

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start. The placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

This is step 4 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It reads `{featureTasks}/<feature>.md` and hands each `pending` or `reopened` task to its writer.

You are the orchestrator, not a writer. You MUST NOT write a test, page object, fixture or mock yourself, and you MUST NOT spawn `playwright-test-planner` or `playwright-test-reviewer`. You MUST NOT add, rewrite or approve a `####` block, or change `Oracle:`, steps or expected results. The only files you edit are the task list and `{workflowLedger}`. Do not commit or push.

Read and follow the shared agent policy and the hand-off contract (load the `agentic-testing` skill), the `{conventionsSkill}` skill and the `{environmentsSkill}` skill.

## 1. Argument and task list

The first word of `$ARGUMENTS` is the feature slug. The rest, when present, is the task ids to run; otherwise run every `pending` and `reopened` task in list order.

If `{featureTasks}/<slug>.md` is missing, stop and direct the user to `/test-tasks <slug>`.

Before each task, check its block again in `{featureSpecs}/<slug>.md`: it must still carry `- Status: approved` and still have no test. If not, mark the task `skipped` with the reason and continue. Never implement a block that is not approved, whatever the task list says.

## 2. Preflight

Run each command in `project.preflight`, in order, and check the health conditions in `{environmentsSkill}`. The writers need the live application; the generator also needs the `playwright-test` MCP server.

If a check fails, mark the tasks `blocked` with the command and its result, and stop. Do not reclassify an environment failure as an application defect.

## 3. Run each task

One task at a time. Wait for the writer to finish before the next.

Spawn the writer the task names. Pass the slug, the exact `####` title, `{featureSpecs}/<slug>.md`, any `reopened` finding, and the instruction to implement only that block: add the numbered title and the test in the same change, leave the oracle as it is, and report the red run, `{specCheck}`, and `--repeat-each` for `project.repeatEach`.

Then update the task in the task list:

- `done`, with an entry under `## Evidence`: files changed, and the red run, `{specCheck}` and repeat run results the writer actually reported. A missing result is written `unverified`, never `passed`.
- `recommended`: the writer found the block below {acceptanceTier}. Record its recommendation for `{appRepository}`.
- `held`: the application disagrees with the spec. Record expected and observed behaviour. Do not spawn the healer, and do not change the spec.
- `blocked`: an environment failure. Stop the tasks that depend on it.

A deterministic UI test failure may go to `playwright-test-healer` once, with the assertion preserved. An API test failure goes back to `playwright-api-tester`. An intermittent failure stops for a separate yes from the user before `playwright-flake-hunter`. Never add `test.skip`, `test.fixme`, `test.only` or `@quarantine`.

Tick the task's checkbox only when it is `done`.

## 4. Report and stop

Report each task run: status, writer, files, red run, `{specCheck}`, repeat run (`unverified` where a result is missing). Report held tasks as expected versus observed, and tasks not run and why.

Next step: `/test-validate <slug>`. Do not claim the feature is covered; validation decides that.

**One approved task, one writer, its own evidence. An application defect is held, not healed.**
