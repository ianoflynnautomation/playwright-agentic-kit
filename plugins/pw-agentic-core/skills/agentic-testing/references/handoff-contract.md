# Playwright agent handoff contract

All eight Playwright specialist agents must finish with this exact structure. Keep it concise, factual, and specific to the assigned task. The `SubagentStop` hook checks that the sections exist; it does **not** prove that claims or test results are true.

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

Do not report `[PASS]` unless the command actually ran and passed. Distinguish generated tests from executed tests. Include repeat-run counts when relevant.

## Shared rules

- Never claim a test passed because it was generated, reviewed, or merely listed.
- Never hide failures by adding `.skip`, `.fixme`, quarantine markers, weakening assertions, or increasing timeouts without an approved reason.
- Separate observed application behaviour from expected behaviour in the specification.
- Classify failures as `application`, `test`, `intermittent`, `environment`, `specification`, or `unknown` only when evidence supports the classification. Otherwise use `unknown` and state what is missing.
- Report every file changed, including supporting fixtures and configuration.
- Do not include secrets, credentials, tokens, personal data, or full environment variable values in the handoff.
- `BLOCKED` and `FAILED` are valid outcomes. Do not manufacture success to satisfy the contract.

## Agent-specific interpretation

| Agent                           | Findings should focus on                                                            | Verification evidence                                      |
| ------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `playwright-test-planner`       | Requirement traceability, scenario coverage, assumptions, approval-needed decisions | Spec validation, if run; otherwise `[NOT RUN]`             |
| `playwright-test-generator`     | Generated scenarios, assertions, fixtures, traceability                             | Exact test command and result; clearly say if not executed |
| `playwright-api-tester`         | API status/schema/filters/paging/order/get-by-id behaviour                          | API acceptance command, report, repeat count if run        |
| `playwright-test-reviewer`      | Defects, missing coverage, weak assertions, maintainability risks                   | Files/lines and rationale; review is not test execution    |
| `playwright-test-healer`        | Root cause, minimal repair, preservation of test intent                             | Before/after failure and rerun evidence                    |
| `playwright-flake-hunter`       | Intermittency, reproduction rate, environmental signals                             | Exact repeat count, pass/fail distribution, traces         |
| `playwright-mutation-auditor`   | Mutants/behavioural gaps and whether tests detect them                              | Mutation command, killed/survived results                  |
| `playwright-exploratory-tester` | Observed workflows, unexpected behaviour, evidence                                  | Environment/seed details and reproducible steps            |
