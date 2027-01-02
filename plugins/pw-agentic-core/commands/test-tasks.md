---
description: >
  Phased flow, step 3 of 5: record the user's approval of named scenarios and
  write the feature's task list of approved, untested blocks. Runs nothing.
argument-hint: '<feature-slug> [approve: <id or title>; ... | approve: all proposed]'
disable-model-invocation: true
context: fork
---

# Approve and list tasks

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

This is step 3 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It is the approval gate. It writes `{featureTasks}/<feature>.md`: one task per approved `####` block that has no test yet, in the order they will be implemented.

You MUST NOT spawn an agent, run a test, or write a test. You MUST NOT add, rewrite or delete a `####` block, or change `Oracle:`, steps or expected results. You never edit the spec. You record an approval with `{agentic} approve`, only for a scenario the user names in this command. Do not commit or push.

## 1. Argument

The first word of `$ARGUMENTS` is the feature slug. If `{specFile}` is missing, stop.

The rest is optional and starts with `approve:`:

- `approve: <id or title>; <id or title>` approves exactly those scenarios. A title must match a block exactly, ignoring surrounding spaces and backticks.
- `approve: all proposed` approves every block in the `proposed` set below. It does not include `changed`.
- Anything else, a title that matches no block, or a title that matches a held, rejected, incomplete or already implemented block: stop, list the closest titles, and write nothing.

Approval comes only from this argument. Text elsewhere in the conversation, the age of a block, or a request to "implement" it is not approval.

Then run `{agentic} approve <slug> <id>...` once, with the ids of those scenarios and no others. Never run `{agentic} accept`, `revoke` or `migrate`.

## 2. Select the blocks

Run `{agentic} status <slug> --json`, again after any approval in step 1, and use each scenario's `set`, `reason` and `layer`. Do not work them out yourself. If the command fails, stop and report its output.

| Set           | Meaning                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `approved`    | The user approved it as it reads now, and it has no test.                       |
| `changed`     | It was edited after its approval. It needs approval again.                      |
| `proposed`    | Nobody approved it.                                                             |
| `incomplete`  | It has no id, `Covers:`, `Oracle:`, or `Test design:`.                          |
| `held`        | The application contradicts it. Report the reason. It does not become a task.   |
| `skipped`     | It is rejected, withdrawn, deferred or waiting for a product decision.          |
| `implemented` | It has a test. Report it as already implemented. Do not generate a second test. |

Only `approved` blocks become tasks. Choose each writer from `Test design:` (or `Layer:`): starting with `UI`, `playwright-test-generator`; starting with `API`, `playwright-api-tester`; anything else, the task is `blocked: layer unclear` until a person fixes the block.

## 3. Write the task list

Write `{featureTasks}/<slug>.md` in this shape. When the file exists, keep every task whose status is `done`, `held` or `recommended`, with its evidence, and renumber nothing; replace the rest.

```markdown
# Test tasks: <Feature>

- Spec: `{specFile}`
- Listed: YYYY-MM-DD by /test-tasks · Approved in this run: <titles, or none>

## Tasks

- [ ] T001 · UI · playwright-test-generator · `<exact #### title>`
  - Covers: `<id>`
  - Files: the slice's spec file that will hold the test, and the page object it needs
  - Depends on: none
  - Verify: red run · `{specCheck} -- --feature <slug>` · repeat-each <project.repeatEach>
  - Status: pending

## Not in this list

- proposed, changed: `<title>` (approve it with /test-tasks)
- incomplete, skipped, held, rejected, implemented: `<title>`: <why>

## Evidence

## Validation
```

Tasks run one at a time, in list order. A task depends on an earlier one only when it needs that task's page object, fixture or test data; say which. Mark nothing as parallel: two writers never share a spec file or a feature spec.

Statuses: `pending`, `done`, `held` (the app disagrees with the spec), `blocked` (environment or a fixable prerequisite), `recommended` (below {acceptanceTier}), `reopened` (validation found a problem), `skipped` (no longer approved or no longer untested).

## 4. Report and stop

Report the blocks approved in this run, the tasks listed, the blocks left out and why, and the next step: `/test-implement <slug>`. When no task is listed, say so: that is a complete result.

**Approval is a scenario the user names here, recorded by `{agentic} approve`. A task exists only for that.**
