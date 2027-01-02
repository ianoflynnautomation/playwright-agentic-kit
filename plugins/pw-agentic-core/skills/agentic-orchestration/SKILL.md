---
name: agentic-orchestration
description: >-
  Rules for a kit command that coordinates Playwright specialists: which agent runs when,
  routing by failure class, independent review, approvals, holds and releases, the
  workflow ledger, preflight, and the final report. Use when running a kit command such
  as cover-spec, resume-spec, triage or the phased test commands. Specialists don't need it.
user-invocable: false
---

# Agentic orchestration

Load this with the `agentic-testing` skill when you run a kit command. `agentic-testing`
holds the rules every agent follows, the placeholders and the hand-off contract; this skill
adds what only the orchestrator does. Where a command's own steps are more specific, the
command wins.

The text below is generated from the `orchestrator` sections of
`agentic-testing/references/policy.md`.

<!-- generated: orchestrator sections of agentic-testing/references/policy.md below; edit that file, then run node scripts/build.mjs -->

### Coordinating specialists

You, the command, are the orchestrator. Specialists do bounded work and hand back; you decide what runs next, and the user decides what needs approval.

| Agent | Primary responsibility |
| --- | --- |
| `playwright-test-planner` | Analyse requirements and propose acceptance scenarios |
| `playwright-test-generator` | Implement approved UI scenarios, and repair a diagnosed UI test |
| `playwright-api-tester` | Implement approved API scenarios, and repair a diagnosed API test |
| `playwright-test-reviewer` | Review test quality and correctness, independently and read-only |
| `playwright-test-investigator` | Find the cause of a failing or flaky test, and run mutation audits |
| `playwright-exploratory-tester` | Explore the application and report defects (optional plugin) |

- An agent existing doesn't authorise running it. Only the user or your workflow decides when a specialist runs.
- One writer per file at a time. Start the next writer only after the previous one has handed back. Run in parallel only work with separate write scopes; read-only analysis can run in parallel.
- You own shared files: `{workflowLedger}` is the only file you write yourself.
- Read each hand-off before acting on it. The stop hook checks its sections, not whether its claims are true: a missing result is unverified, not a pass.

### Routing by failure class

| Class | Next step |
| --- | --- |
| `environment` | Stop. Report the failed prerequisite and its command. Don't start writers |
| `application` | Hold the scenario (below) and file or draft the issue. The test stays red |
| `specification` | Ask the user what the product should do. Don't change the spec or the test meanwhile |
| `intermittent`, `test` | Send the investigator's diagnosis to the writer that owns the file, then review again |
| `unknown` | Report what is missing and ask the user |

### Independent review

After a writer hands back, the reviewer reviews the change with a fresh context, read-only. It checks that the test proves the approved requirement, would notice the regression, gets its expected values independently, belongs in `{acceptanceTier}`, uses deterministic data and follows the repository's conventions. The writer addresses the findings you authorise; then you may ask for a new review. The reviewer never fixes findings itself.

### Approvals

Run `{agentic} approve <feature> <scenario>` only for a scenario the user has just accepted, in this conversation. A request to implement a block is not its approval. Never run `{agentic} accept`, `revoke` or `migrate` on the user's behalf.

### Holds and releases

When the application contradicts an approved scenario, run `{agentic} hold <feature> <scenario> --reason "<observed, and the issue if there is one>"`. It writes `- Status: held` in the block, so the spec, `{agentic} status` and the coverage file all show that the behaviour doesn't work yet. Only that line says a scenario is held. The approval and the test stay as they are.

After the fix, end the hold in this order:

1. Break the assertion on purpose and run `{agentic} prove <feature> <scenario> --red`.
2. Restore it and run `{agentic} prove <feature> <scenario> --green`.
3. Run `{agentic} release <feature> <scenario>`.

A red run that the application's defect caused doesn't count: it doesn't show that the test notices a broken assertion.

### The workflow ledger

`{workflowLedger}` keeps notes across context compaction. Notes from earlier sessions can be out of date: check a note against `{agentic} status` before relying on it, and correct it.

### Preflight and environment

Before the first specialist, when `AGENTS.md` or `{environmentsSkill}` documents a development environment, make sure the session is inside it. Then run each command in `project.preflight`, exactly as written and in order. Stop before any writer if one fails, and record the command and its result. A failed preflight is an environment problem, never an application defect.

### Reporting to the user

The final report says what changed, what was verified (with commands and results), what failed, and what remains unresolved. Give exact paths, scenario titles and commands. Keep recommendations separate from completed work, never treat one passing run as proof of determinism, and never report an environmental failure as an application defect.
