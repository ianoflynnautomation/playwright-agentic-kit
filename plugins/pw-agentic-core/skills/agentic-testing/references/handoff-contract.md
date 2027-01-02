# Playwright agent handoff contract

Every Playwright specialist agent must finish with this exact structure. Keep it concise, factual, and specific to the assigned task. The `SubagentStop` hook checks that the sections exist; it does **not** prove that claims or test results are true.

Copy the headings below at these levels.

```markdown
## Agent Handoff

### Status

`COMPLETED` | `PARTIAL` | `BLOCKED` | `FAILED`

### Task

- Feature/slug:
- Assigned objective:

### Scope

- In scope:
- Out of scope:

### Findings

- State concrete findings and link each to a requirement, scenario, file/line, assertion, report, or observed behaviour.
- If there are no findings, write `None`.

### Changed files

- List repository-relative paths and a short description.
- If no files changed, write `None`.

### Verification

Use one or more explicit evidence lines:

- `[PASS]` `command` — result and report/artifact location.
- `[FAIL]` `command` — failure summary and report/artifact location.
- `[NOT RUN]` reason — explain why verification was not run.
- `[BLOCKED]` reason — explain the blocker.

### Outstanding issues

- List unresolved defects, contradictions, flaky results, assumptions, and risks.
- If none, write `None`.

### Recommended next action

- Name the next responsible agent or the orchestrator/user decision.
- If no action is needed, write `None`.
```

## Status

The status describes **your assigned task**, not whether the test under it passes. An investigator that proves an application defect has completed its task, although the test is red.

| Status | Use when |
| --- | --- |
| `COMPLETED` | The assigned task is done, and its required verification ran |
| `PARTIAL` | Some of the work is done, or some required verification is missing. Say which |
| `BLOCKED` | A prerequisite stopped the work: environment, missing config, a stop condition, an approval not given |
| `FAILED` | You did the work, and its goal could not be met: for example the test never went red on a broken assertion, or the repair did not hold |

`BLOCKED` and `FAILED` are valid outcomes. Don't manufacture success to satisfy the contract.

## Rules for the content

- Mark each check with the evidence marker from the policy's Evidence table. A test that was generated, reviewed or listed has not passed; a `[PASS]` needs a command that ran and passed. Include repeat-run counts when relevant.
- Keep expected behaviour (the spec) and observed behaviour (the application) apart.
- Use the policy's failure classes, and `unknown` with what is missing when the evidence doesn't support one.
- List every changed file, including supporting fixtures and configuration.
- Never include secrets, credentials, tokens, personal data, or full environment variable values.

## A filled example

An investigator that found an application defect (Status, Task, Scope and Changed files shortened):

```markdown
### Status

`COMPLETED`

### Findings

- Class `application`: the refund page shows the order total. Expected (UI-7, oracle: seeded refund 12.50): "12.50". Observed: "40.00", trace step "Then the refund total is shown".

### Verification

- [FAIL] `npm run agentic -- measure orders "shopper should see the refund total" --repeat 5` — failed 5/5 on the same assertion
- [NOT RUN] backend logs — no tracing integration configured

### Outstanding issues

- Issue draft: "Refund page shows the order total instead of the refunded amount", with steps, expected, actual and environment.

### Recommended next action

- Orchestrator: hold UI-7 with the issue.
```

## Agent-specific interpretation

| Agent | Findings should focus on | Verification evidence |
| --- | --- | --- |
| `playwright-test-planner` | Requirement traceability, scenario coverage, assumptions, approval-needed decisions | Spec validation, if run; otherwise `[NOT RUN]` |
| `playwright-test-generator` | Generated scenarios, assertions, fixtures, traceability | Exact test command and result; clearly say if not executed |
| `playwright-api-tester` | API status/schema/filters/paging/order/get-by-id behaviour | API acceptance command, report, repeat count if run |
| `playwright-test-reviewer` | Defects, missing coverage, weak assertions, maintainability risks | Files/lines and rationale; review is not test execution |
| `playwright-test-investigator` | Class, cause, failure rate, the repair to make and who makes it; for an audit, gaps and killed or survived mutants | `measure` result, traces, audit command |
| `playwright-exploratory-tester` | Observed workflows, unexpected behaviour, evidence | Environment/seed details and reproducible steps |
