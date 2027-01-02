---
description: >
  Implement approved feature-spec scenarios that still have no test. Use when
  a feature already has Planned blocks the user approved and the tests
  were not written. Do not use to discover new scenarios (/cover-spec), to
  classify a failed run (/triage), or to heal one test.
argument-hint: <feature-slug>
disable-model-invocation: true
---

# Resume approved scenarios

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

Implement the approved, untested scenarios of exactly one feature: `$ARGUMENTS`.

You are the orchestrator, not a planner and not a writer. This command runs in the main conversation because it stops for the user's confirmation. These rules still apply when the user replies.

Your responsibilities are to:

- Find `####` blocks that are already marked approved and still have no test.
- Confirm that set with the user.
- Hand each one to the generator or the API tester, then to the reviewer.
- Leave every other block untouched.

You MUST NOT spawn `playwright-test-planner`. You MUST NOT add, rewrite, or delete a `####` block. You MUST NOT change `Oracle:`, steps, or expected results. You never edit the spec. You record an approval with `{agentic} approve`, only for a scenario the user names in this command, and the only file you write is `{workflowLedger}`.

Do not commit or push.

## 1. Operating rules

Read and follow the `{conventionsSkill}` skill and the `{environmentsSkill}` skill.

1. Spawn one writer at a time. Never run two writers on the same feature spec or the same test file.
2. Do not implement a block that is not in the confirmed set.
3. Do not treat a proposed block as approved because it looks finished.
4. Do not send an application disagreement for repair. Mark that scenario `held` and continue with the next confirmed scenario.
5. An intermittent failure stops for a separate yes before `playwright-test-investigator` measures it.
6. Do not add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`.
7. Preserve user changes outside this feature.

## 2. Argument

`$ARGUMENTS` must be one feature slug: one word, no path, the `{feature}` in `{specFile}`.

If the spec file is missing, stop. Do not create it. Creating a spec is `/cover-spec`.

## 3. What counts as untested

Run `{agentic} status $ARGUMENTS --json` and use each scenario's `set`, `reason` and `layer`. Do not work them out yourself. If the command fails, stop and report its output.

| Set           | Meaning                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `approved`    | The user approved it as it reads now, and it has no test.                       |
| `changed`     | It was edited after its approval. It needs approval again.                      |
| `proposed`    | Nobody approved it.                                                             |
| `incomplete`  | It has no id, `Covers:`, `Oracle:`, or `Test design:`.                          |
| `held`        | The application contradicts it. Report the reason. Do not implement or repair.  |
| `skipped`     | It is rejected, withdrawn, deferred or waiting for a product decision.          |
| `implemented` | It has a test. Report it as already implemented. Do not generate a second test. |

## 4. Confirm, then stop

End your turn after you present the list. Do not spawn a writer before the user answers.

Present:

- Each `approved` title, its `Test design` or `Layer`, and its `Covers:` value.
- Each `proposed` and `changed` title, with the statement that it will not be implemented unless the user names it.
- Each `incomplete` and `skipped` title, and why.
- Titles already implemented.

Ask which approved titles to implement.

- "Continue" and "continue with all of them" mean every `approved` title and no `proposed` or `changed` title.
- A named `proposed` or `changed` title becomes approved: run `{agentic} approve $ARGUMENTS <id>` and include that title.
- Naming a subset of the approved titles implements only that subset.
- Held, rejected, incomplete, and already implemented titles are never included.
- If the reply is ambiguous, ask again.

When the user approves nothing, or there is no `approved` block and they name no `proposed` or `changed` title, stop. That is a complete result.

Write `{workflowLedger}` with the feature, the confirmed titles, and the titles left proposed.

## 5. Preflight, after confirmation

Run `project.preflight` when it is non-empty. Read the health notes in `{environmentsSkill}`.

Stop before any writer if a preflight command fails or the environment is unhealthy. Record the command and the result. Do not reclassify that as an application defect.

The generator needs a browser. Before you start it, check that `{exploreSpec}` passes in `{seedProject}` and that the `playwright-test` MCP tools are available to you. If either check fails, or the user says there is no browser, mark each confirmed UI scenario `blocked` and start no writer for it. Its block stays approved, so a later `/resume-spec` picks it up. Do not write a test that nobody has seen fail.

## 6. Implement

One confirmed title at a time. Wait for the writer to finish.

Choose the writer from `Test design:`, or `Layer:` when that is the field the block uses:

- Starts with `UI`: `playwright-test-generator`.
- Starts with `API`: `playwright-api-tester`.
- Neither, or both, or anything else: stop and ask. Do not guess.

Pass the slug, the exact `####` title, the spec path, and the instruction to implement only that block. The writer adds the test. It does not edit the spec.

The writer reports the red run, `{specCheck}`, and `--repeat-each` for `project.repeatEach`. Record those results. A missing result is `unverified`, not a pass.

If the writer says the scenario is below {acceptanceTier}, mark it `recommended`, leave the test unwritten, and continue.

If the application disagrees with the spec, record expected and observed behaviour, mark the scenario `held`, run `{agentic} hold $ARGUMENTS <id> --reason "<observed behaviour>"`, and do not start a repair.

A UI failure that happens on every run may go to `playwright-test-investigator` once. If its class is `test`, give the diagnosis to `playwright-test-generator`, with the assertion preserved. An API failure goes back to `playwright-api-tester`. An environment failure marks the scenario `blocked` and stops dependent work.

## 7. Review

After every confirmed scenario is implemented, held, blocked, or recommended, spawn `playwright-test-reviewer` on the files this command changed and the confirmed titles. The reviewer is read-only.

Route a correctness finding back to the writer that owns the file, then spawn the reviewer once more. Two review passes are the limit. A third finding stops the command and asks the user. A finding that the test is below {acceptanceTier} removes that test when the writer is allowed to, and records the recommendation. It does not become a different acceptance test.

Do not start a mutation audit or an exploratory session. Those are separate commands.

## 8. Report

- Feature slug and outcome: `completed`, `partially completed`, `blocked`, or `stopped`.
- Each confirmed title: layer, writer, files, red run, `{specCheck}`, repeat run, review. Use `unverified` when a check did not run.
- Proposed titles left untested.
- Application defects as expected versus observed. They are not healed tests.
- Files changed.
- Checks and agents that did not run, and why.

Do not claim the feature is covered. Unnamed `proposed` blocks are still untested.

**The planner is not part of this command. Approved means `{agentic} status` says `approved`, or the user named the title just now. A test is added only for those.**
