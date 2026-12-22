---
description: >
  Phased flow, step 3 of 5: record the user's approval of named scenarios and
  write the feature's task list of approved, untested blocks. Runs nothing.
argument-hint: '<feature-slug> [approve: <title>; <title> | approve: all proposed]'
disable-model-invocation: true
context: fork
---

# Approve and list tasks

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start. The placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

This is step 3 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It is the approval gate. It writes `{featureTasks}/<feature>.md`: one task per approved `####` block that has no test yet, in the order they will be implemented.

You MUST NOT spawn an agent, run a test, or write a test. You MUST NOT add, rewrite or delete a `####` block, or change `Oracle:`, steps or expected results. The only spec edit you make is `- Status: approved` on a block the user names in this command. Do not commit or push.

## 1. Argument

The first word of `$ARGUMENTS` is the feature slug. If `{featureSpecs}/<slug>.md` is missing, stop.

The rest is optional and starts with `approve:`:

- `approve: <title>; <title>` approves exactly those `####` titles. A title must match a block exactly, ignoring surrounding spaces and backticks.
- `approve: all proposed` approves every block in the `proposed` set below.
- Anything else, a title that matches no block, or a title that matches a held, rejected, incomplete or already implemented block: stop, list the closest titles, and write nothing.

Approval comes only from this argument. Text elsewhere in the conversation, the age of a block, or a request to "implement" it is not approval.

For each approved block, add `- Status: approved` as its last bullet, after `Why:` when that bullet exists.

## 2. Select the blocks

Read `{featureSpecs}/<slug>.md` and the specs in the feature's slice: the folder on the spec's **Slice** line, or `{featureTests}/<slug>/` when it names none. A block is untested when it is a `####` block under `## Planned` (not under Held or Rejected), its title is not a numbered title under `## Scenarios`, the spec does not mark the title withdrawn or retired anywhere (for example a withdrawn line under `## Scenarios`), and no `test()` in the slice uses that title.

| Set           | Rule                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `approved`    | Untested, and has `- Status: approved` (including the ones approved in step 1).                  |
| `proposed`    | Untested, with no `Status:` line.                                                                |
| `incomplete`  | `Covers:` or `Oracle:` is missing, or `Test design:` and `Layer:` are both missing.              |
| `skipped`     | `Status:` is not `approved`, the title is under Held or Rejected, or the spec marks it withdrawn. |
| `implemented` | Has a numbered title or a `test()`.                                                              |

Only `approved` blocks become tasks. Choose each writer from `Test design:` (or `Layer:`): starting with `UI`, `playwright-test-generator`; starting with `API`, `playwright-api-tester`; anything else, the task is `blocked: layer unclear` until a person fixes the block.

## 3. Write the task list

Write `{featureTasks}/<slug>.md` in this shape. When the file exists, keep every task whose status is `done`, `held` or `recommended`, with its evidence, and renumber nothing; replace the rest.

```markdown
# Test tasks: <Feature>

- Spec: `{featureSpecs}/<slug>.md`
- Listed: YYYY-MM-DD by /test-tasks · Approved in this run: <titles, or none>

## Tasks

- [ ] T001 · UI · playwright-test-generator · `<exact #### title>`
  - Covers: `<id>`
  - Files: the slice's spec file that will hold the test, and the page object it needs
  - Depends on: none
  - Verify: red run · `{specCheck} -- --feature <slug>` · repeat-each <project.repeatEach>
  - Status: pending

## Not in this list

- proposed: `<title>` (approve it with /test-tasks)
- incomplete, skipped, held, rejected, implemented: `<title>`: <why>

## Evidence

## Validation
```

Tasks run one at a time, in list order. A task depends on an earlier one only when it needs that task's page object, fixture or test data; say which. Mark nothing as parallel: two writers never share a spec file or a feature spec.

Statuses: `pending`, `done`, `held` (the app disagrees with the spec), `blocked` (environment or a fixable prerequisite), `recommended` (below {acceptanceTier}), `reopened` (validation found a problem), `skipped` (no longer approved or no longer untested).

## 4. Report and stop

Report the blocks approved in this run, the tasks listed, the blocks left out and why, and the next step: `/test-implement <slug>`. When no task is listed, say so: that is a complete result.

**Approval is a title the user names here, written as `Status: approved`. A task exists only for that.**
