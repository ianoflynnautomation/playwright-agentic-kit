---
description: >
  Phased flow, step 2 of 5: settle a feature spec's open questions, then have
  the planner propose scenarios for its untested criteria. Approves nothing.
argument-hint: <feature-slug> [answers to open questions]
disable-model-invocation: true
context: fork
---

# Clarify, then plan

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

This is step 2 of `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`. It reads `{specFile}`, records the user's answers, and has `playwright-test-planner` add proposed `####` blocks. It stops before anything is approved.

You are the orchestrator. You MUST NOT write a `####` block, an `Oracle:`, an approval, or a test yourself, and you MUST NOT spawn a writer (`playwright-test-generator`, `playwright-api-tester`). The only spec edits you make are under `## Clarifications` and `## Open questions`. Do not commit or push.

Read and follow the `{conventionsSkill}` skill and the `{environmentsSkill}` skill.

## 1. Argument

The first word of `$ARGUMENTS` is the feature slug. If `{specFile}` is missing, stop and direct the user to `/test-specify <slug> <source>`. Do not create it.

The text after the slug is the user's answers. It is never approval of a scenario, and it never changes an existing `Oracle:` or expected result. An answer that contradicts an existing oracle is recorded as a contradiction and held for a product decision, not applied.

## 2. Clarify

Collect the questions:

- Every `(open)` line under `## Open questions`.
- Up to five new questions you find yourself, most important first: an untested criterion with no oracle source, a vague expected outcome, two sources that disagree, or seed data the criterion needs that you cannot find.

Record each answer the user gave in this run:

- Under `## Clarifications` (create it after `## Open questions`), add `### Session YYYY-MM-DD` once, then `- Q<n>: <question> → A: <the user's words>`.
- Change that question's marker from `(open)` to `(answered YYYY-MM-DD)`.

Use only the user's words. Never answer a question yourself, and never treat the source, the application's behaviour or a guess as the answer. Add new questions as `(open)` lines.

A criterion is **blocked** while an open question names it. When every untested criterion is blocked, present the open questions and stop. That is a complete result.

## 3. Preflight

Run each command in `project.preflight`, in order. If one fails, stop and report it. Do not start the planner.

Then check the browser prerequisites: the application answers, the health conditions in `{environmentsSkill}` hold, the explore check (`{exploreSpec}` in `{seedProject}`) passes, and the `playwright-test` MCP server's tools are available to you. All pass: a **live run**. Otherwise, or when the user says the browser is not available: a **code-only run**. Record which check failed. A failed browser check is not an application defect.

## 4. Plan

Spawn `playwright-test-planner` once. Pass:

- The slug and `{specFile}`.
- The criteria to plan: Coverage rows that say `not tested` and are not blocked. List the blocked ones as excluded.
- That `## Clarifications` holds the user's answers and is part of the specification.
- Live run or code-only run, with the failed check.
- These limits: add `####` blocks under `## Planned`; record a lower-tier criterion under `## Rejected` as a recommendation for `{appRepository}`; put a contradiction under `## Held for a product decision`; name each new scenario in the **Owned by** cell of the criteria it covers; add no line under `## Scenarios`; record no approval; write no test.

Wait for it to finish.

## 5. Present and stop

Report:

- Questions answered in this run, and those still open.
- Each new scenario's id and title, its Test design or layer, and its `Covers:`. Status: `proposed`.
- Lower-tier recommendations, held items, and contradictions.
- Blocked criteria and the question that blocks each.
- Live run or code-only run.

Then stop. Approval is the next step: `/test-tasks <slug> approve: <id>; <id>`, or `approve: all proposed`. Do not run `{agentic} approve`, and do not ask the user to approve in this session.

**Clarify records the user's words. Plan proposes. Neither approves.**
