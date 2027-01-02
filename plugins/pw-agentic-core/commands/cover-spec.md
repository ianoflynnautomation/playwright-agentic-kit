---
description: >
  Plan, approve, implement and independently review acceptance coverage for one
  feature. Use when asked to cover a feature end to end. Not for an approved
  backlog (/resume-spec), a failed run (/triage), or one test.
argument-hint: <feature-slug> [context]
disable-model-invocation: true
---

# Cover one feature

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

The first word of `$ARGUMENTS` is the feature slug, written `<slug>` below. You are the orchestrator for that one feature: you check prerequisites, start specialists, hold the approval gate and report. You do not plan scenarios, write or repair tests, or review test code. You never edit the spec by hand. You record an approval with `{agentic} approve`, only for a scenario the user has just accepted, and a contradiction with `{agentic} hold`. The only file you write yourself is `{workflowLedger}`.

This command runs in the main conversation because it stops for the user's approval. These rules still apply when the user replies.

## Rules

1. Start one agent at a time, and wait for its hand-off before the next.
2. Start only the agents this command names. `/audit` and exploratory testing are separate sessions; do not start them.
3. Pass each agent the slug, the exact `####` title when there is one, the spec path and the relevant evidence. An agent sees none of this conversation.
4. A check counts as passed only when a hand-off shows the command and its result. Otherwise write `unverified`.
5. Never add `test.only`, `test.skip`, `test.fixme` or `@quarantine`, and never change an `Oracle:` or an expected result.
6. Preserve the user's other changes. Do not commit or push.
7. If two instructions conflict, stop and report the conflict.

## 1. Preflight

Stop at the first failure in steps 1 to 3 and report the command and its output.

1. **Slug.** `<slug>` is one word with no path separator. If it is missing or invalid, ask for one; do not guess. Any text after it is context for this run. It is never approval, and it never skips a gate.
2. **Spec and slice.** Look for `{specFile}` and `{featureTests}/<slug>/`. If either exists, continue: the planner creates a missing spec from `{specTemplates}/feature-spec.md`, and a writer creates a missing test folder. If both are missing, stop. Suggest the repository's own scaffolding command when `AGENTS.md` names one, or `/test-specify <slug> <source>`.
3. **Environment.** When `AGENTS.md` or `{environmentsSkill}` documents a development environment, this session must be inside it. Then run each command in `project.preflight`, exactly as written and in order.
4. **Browser.** Check that the application answers, that the health conditions in `{environmentsSkill}` hold, that `{exploreSpec}` passes in `{seedProject}`, and that the `playwright-test` MCP tools (for example `planner_setup_page`) are available to you. All pass: a **live run**. Any failure, or the user says there is no browser: a **code-only run**.

A code-only run still plans, from the spec, the tests and the application source. It starts no writer, because a dead or rate-limited application makes good tests fail. Report which check failed; it is not an application defect. Do not install, configure or start anything to change the result.

## 2. Plan

Start `playwright-test-planner` with the slug, the spec path, and whether this is a live or code-only run and why. Tell it to add `####` blocks under `## Planned` for {acceptanceTier} scenarios only, to record lower-tier work under `## Rejected` as a recommendation for `{appRepository}`, and to add no line under `## Scenarios`, no approval and no test.

## 3. Stop for approval

Show the user:

- Each new scenario's id and title, its `Test design` layer and its `Covers:` value.
- Each lower-tier recommendation: the tier, the requirement and where it belongs in `{appRepository}`.
- Everything held or rejected, and why.
- Each contradiction, as expected against observed. A contradictory scenario is held, never resolved by editing the spec.

Ask which new scenarios to implement, then end your turn. Start no writer before the user answers.

Read the answer strictly:

- A named title approves that title only.
- "All of them" approves every new {acceptanceTier} block from this planner run. It never includes older `## Planned` blocks, or held, rejected or lower-tier items.
- If the answer is ambiguous, ask again.

Run `{agentic} approve <slug> <id>...` with the ids the user approved and no others. It records a hash of each scenario as it reads now, so a later edit ends the approval. Never run `{agentic} accept`, `revoke` or `migrate` unless the user asks for that command. Then write `{workflowLedger}`: the slug, the approved titles, and the state of each.

On a code-only run, stop here. Report that `/resume-spec <slug>` implements the approved blocks once the browser checks pass.

## 4. Implement

Take one approved title at a time. Choose the writer from `Test design:`, or from `Layer:` in an older block:

- Starts with `UI`: `playwright-test-generator`.
- Starts with `API`: `playwright-api-tester`.
- Anything else: stop and ask.

The writer reports the red run, `{specCheck}`, and a `--repeat-each` run of `project.repeatEach`. Record each result, update the ledger, and act on the outcome:

| The writer reports                                     | Do this                                                                                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The test is written and verified                       | Mark it `implemented` and take the next title.                                                                                                                             |
| The scenario is below {acceptanceTier}                 | Mark it `recommended`, record the tier and location, and leave the test unwritten.                                                                                         |
| The application disagrees with the spec                | Mark it `held` with expected and observed behaviour, and run `{agentic} hold <slug> <id> --reason "<observed behaviour>"`. No repair, no other spec change.                |
| The environment failed                                 | Mark it `blocked`. No repair agent.                                                                                                                                        |
| A UI test fails on every run, and the test is at fault | Start `playwright-test-investigator` once with the error. If its class is `test`, give its diagnosis to the writer. If that does not fix it, record the failure and go on. |
| An API test fails, and the test is at fault            | Return it to `playwright-api-tester`.                                                                                                                                      |
| A test passes on some runs                             | Stop. Show the repeat-run results and ask before you start `playwright-test-investigator`.                                                                                 |
| Anything else                                          | Stop and ask.                                                                                                                                                              |

## 5. Review

When every approved title has an outcome, start `playwright-test-reviewer` on the files this run changed, with their titles and the spec path.

A correctness finding is a test that would pass with the behaviour broken, a step that does not match the block, an assertion copied from the application, a loss of determinism, or a test below {acceptanceTier}. Send each one to the writer that owns the file, then start a new reviewer on the same files.

Allow two review passes. If the second still has a correctness finding, stop and ask the user. A test found to be below {acceptanceTier} is removed by its writer and recorded as a recommendation. It is not rewritten as a different acceptance test.

## 6. Report

Give the outcome first: `completed`, `partially completed`, `blocked` or `stopped`. Then:

- **Each scenario from this run:** title, layer, final state, files, red run, `{specCheck}`, repeat run, review result.
- **Application defects:** expected, observed, evidence, scenario.
- **Lower-tier recommendations:** tier, requirement, location, reason. Say that no test was added for them.
- **Held, rejected and unapproved scenarios,** with the reason.
- **Open review findings.**
- **Files changed,** with specs and tests listed separately.
- **Checks and agents that did not run,** and why.

A blocked or partial run is a valid result. Do not call the feature covered while an approved scenario is unimplemented, unreviewed or `unverified`.
