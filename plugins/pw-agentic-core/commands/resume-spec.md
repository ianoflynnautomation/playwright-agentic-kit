---
description: >
  Implement approved feature-spec scenarios that still have no test. Use when
  a feature already has Planned blocks marked Status: approved and the tests
  were not written. Do not use to discover new scenarios (/cover-spec), to
  classify a failed run (/triage), or to heal one test.
argument-hint: <feature-slug>
disable-model-invocation: true
---

# Resume approved scenarios

Load the `agentic-testing` skill first: it holds the shared policy, the meaning of each `{placeholder}` and the hand-off contract. Then read `agentic.config.json` at the repository root.

Implement the approved, untested scenarios of exactly one feature: `$ARGUMENTS`.

You are the orchestrator, not a planner and not a writer. This command runs in the main conversation because it stops for the user's confirmation. These rules still apply when the user replies.

Your responsibilities are to:

- Find `####` blocks that are already marked approved and still have no test.
- Confirm that set with the user.
- Hand each one to the generator or the API tester, then to the reviewer.
- Leave every other block untouched.

You MUST NOT spawn `playwright-test-planner`. You MUST NOT add, rewrite, or delete a `####` block. You MUST NOT change `Oracle:`, steps, or expected results. The only spec edits you may make yourself are `- Status: approved` on a block the user names in this command, and `{workflowLedger}`.

Do not commit or push.

## 1. Operating rules

Read and follow the `{conventionsSkill}` skill and the `{environmentsSkill}` skill.

1. Spawn one writer at a time. Never run two writers on the same feature spec or the same test file.
2. Do not implement a block that is not in the confirmed set.
3. Do not treat a proposed block as approved because it looks finished.
4. Do not send an application disagreement to the healer. Mark that scenario `held` and continue with the next confirmed scenario.
5. An intermittent failure stops for a separate yes before `playwright-flake-hunter`.
6. Do not add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`.
7. Preserve user changes outside this feature.

## 2. Argument

`$ARGUMENTS` must be one feature slug: one word, no path, the basename of `{featureSpecs}/<slug>.md`.

If the spec file is missing, stop. Do not create it. Creating a spec is `/cover-spec`.

## 3. What counts as untested

Read `{featureSpecs}/$ARGUMENTS.md` and the specs in the feature's slice: the folder on the spec's **Slice** line, or `{featureTests}/$ARGUMENTS/` when it names none.

A block is untested when all of these hold:

- It is a `####` block under `## Planned`. Ignore `## Held` and `## Rejected`.
- Its title is not a numbered title under `## Scenarios`.
- No `test()` in the slice uses that title.
- The spec does not mark the title withdrawn or retired anywhere (for example a withdrawn line under `## Scenarios`).

Split the untested blocks:

| Set          | Rule                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `approved`   | The block has `- Status: approved`.                                                              |
| `proposed`   | It has no `Status:` line. It was never accepted, including backlogs written before that line.    |
| `incomplete` | `Covers:` or `Oracle:` is missing, or `Test design:` and `Layer:` are both missing.              |
| `skipped`    | `Status:` is anything other than `approved`, or the title is also listed under Held or Rejected. |

A block that already has a numbered title or a `test()` is out of scope even if it still says `Status: approved`. Report it as already implemented. Do not generate a second test.

## 4. Confirm, then stop

End your turn after you present the list. Do not spawn a writer before the user answers.

Present:

- Each `approved` title, its `Test design` or `Layer`, and its `Covers:` value.
- Each `proposed` title, with the statement that it will not be implemented unless the user names it.
- Each `incomplete` and `skipped` title, and why.
- Titles already implemented.

Ask which approved titles to implement.

- "Continue" and "continue with all of them" mean every `approved` title and no `proposed` title.
- A named `proposed` title becomes approved: write `- Status: approved` as its last bullet, after `Why:` when that bullet exists, and include that title.
- Naming a subset of the approved titles implements only that subset.
- Held, rejected, incomplete, and already implemented titles are never included.
- If the reply is ambiguous, ask again.

When the user approves nothing, or there is no `approved` block and they name no `proposed` title, stop. That is a complete result.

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

Pass the slug, the exact `####` title, the spec path, and the instruction to implement only that block. The writer adds the numbered title and the test in the same change. It does not edit the oracle.

The writer reports the red run, `{specCheck}`, and `--repeat-each` for `project.repeatEach`. Record those results. A missing result is `unverified`, not a pass.

If the writer says the scenario is below {acceptanceTier}, mark it `recommended`, leave the test unwritten, and continue.

If the application disagrees with the spec, record expected and observed behaviour, mark the scenario `held`, and do not spawn the healer.

A deterministic UI failure may go to `playwright-test-healer` once, with the assertion preserved. An API failure goes back to `playwright-api-tester`, not the healer. An environment failure marks the scenario `blocked` and stops dependent work.

## 7. Review

After every confirmed scenario is implemented, held, blocked, or recommended, spawn `playwright-test-reviewer` on the files this command changed and the confirmed titles. The reviewer is read-only.

Route a correctness finding back to the writer that owns the file, then spawn the reviewer once more. Two review passes are the limit. A third finding stops the command and asks the user. A finding that the test is below {acceptanceTier} removes that test when the writer is allowed to, and records the recommendation. It does not become a different acceptance test.

Do not spawn the exploratory tester or the mutation auditor. Those sessions are `/explore` and `/audit`.

## 8. Report

- Feature slug and outcome: `completed`, `partially completed`, `blocked`, or `stopped`.
- Each confirmed title: layer, writer, files, red run, `{specCheck}`, repeat run, review. Use `unverified` when a check did not run.
- Proposed titles left untested.
- Application defects as expected versus observed. They are not healed tests.
- Files changed.
- Checks and agents that did not run, and why.

Do not claim the feature is covered. Unnamed `proposed` blocks are still untested.

**The planner is not part of this command. Approved means `Status: approved`, or a title the user named just now. A test is added only for those.**
