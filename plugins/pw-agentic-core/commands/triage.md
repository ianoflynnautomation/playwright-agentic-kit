---
description: >
  Classify a failed Playwright run before anything is repaired. Use when a
  local run, a results report, or a named test has failed. Do not use to add
  coverage (/cover-spec), and do not use to repair, de-flake, or file an issue
  before the class is known.
argument-hint: '[report.json | spec.ts | test title]'
disable-model-invocation: true
---

# Failure triage orchestrator

Load the `agentic-testing` and `agentic-orchestration` skills first: the first holds the shared policy, the meaning and default of each `{placeholder}` and the hand-off contract; the second holds the rules for coordinating specialists (routing, approvals, holds, the ledger, preflight). Then read `agentic.config.json` at the repository root.

Classify the failed run in `$ARGUMENTS`.

You are the orchestrator. You repair nothing yourself. This command runs in the main conversation because repair needs the user's approval. These rules still apply when the user replies.

Your responsibilities are to:

- Read the failure report and the feature spec.
- Consult each enabled integration that joins a test attempt to backend activity, before you classify.
- Assign one failure class from the shared policy.
- Start no agent until the user approves that exact failure.
- Refuse every repair of an application defect.

You MUST NOT edit a test, page object, fixture, mock, or feature spec. You MUST NOT weaken an assertion, add `test.skip`, `test.fixme`, `test.only`, or `@quarantine`, or change expected behaviour. The only file you may write is `{workflowLedger}`.

Do not commit or push. Do not run the suite. Do not target production. A staging report is in scope only when the user says this run was staging.

## 1. Operating rules

Read and follow these before starting:

- Shared agent policy, including failure classification and evidence words.
- Hand-off format, for any specialist you later spawn.
- Environment instructions: the `{environmentsSkill}` skill.
- Test conventions: the `{conventionsSkill}` skill, when you need to tell a test-owned failure from a product failure.
- Each skill named in `{integrations}`.

If instructions conflict, stop and report the conflict.

1. Do not classify until the report is read and any correlating integration has been run or recorded as not run.
2. Do not treat a missing backend check as evidence for a class.
3. Do not treat one green re-run as proof a failure was intermittent, or as proof it is fixed.
4. Do not spawn a specialist during classification.
5. Do not spawn `playwright-test-generator` or `playwright-api-tester` for an `application`, `environment`, `specification`, or `unknown` failure, or before `playwright-test-investigator` has given a diagnosis.
6. Spawn one agent at a time, and only after the user names the failure.
7. Do not continue past a failed prerequisite that blocks reading the report.
8. Preserve user changes and unrelated repository state.

## 2. Classes

Use only these classes. They are the policy's failure classification, plus `specification` and `unknown` from the hand-off contract.

| Class           | Use it when                                                                                                            | Repair in this command                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `application`   | The running app contradicts the feature spec or its oracle. A backend 5xx, exception, or wrong success payload counts. | None.                                                             |
| `test`          | The same failure repeats, and the spec still describes what the app did. The test, locator, fixture, or mock is wrong. | Investigator, then the writer, after the user names this failure. |
| `intermittent`  | The same test passed and failed without a product or environment cause.                                                | The same, only after a separate approval.                         |
| `environment`   | The app, API, seed, auth, rate limit, flags, or browser prerequisite is unhealthy.                                     | None.                                                             |
| `specification` | The spec contradicts itself, has no oracle, or the test asserts something the spec does not say.                       | None. Do not rewrite the spec to match the app.                   |
| `unknown`       | The evidence does not support a class. Say what is missing.                                                            | None.                                                             |

One failure has one class. A group of failures that share one signature may share one class. Do not promote `unknown` to `application` to have somewhere to send it.

## 3. Argument and report

`$ARGUMENTS` is one of:

- Empty. Read `test-results/results.json` from the last local run.
- A repository-relative path to a Playwright JSON report. Refuse an absolute path, a `..` segment, and any path under `{authState}`.
- A repository-relative test file path, optionally with `:line`. Select failures from `test-results/results.json` whose file (and line, when given) match.
- A single test title. Select matching failures in `test-results/results.json`.

Anything else: stop and state the four forms above. A spec path still reads the last report. It does not run the test.

If the report file is missing or is not a Playwright JSON report, stop. Say the path you opened and that classification did not start. Do not invent failures.

Group the failures with the tool instead of reading the whole report:

```sh
{agentic} classify <report.json>
```

It lists each failing test once, groups them by error, and marks a group `environment` or `intermittent` only when the report itself shows that. Treat a mark as evidence, not as the class: a test that passed on retry can still have hit an application defect. `unresolved` needs sections 5 and 6. Open the report only for what the summary leaves out, such as a trace id annotation.

If the user named a title or a spec and nothing failed under it, stop. Report that the selection is absent or green. Do not widen it.

## 4. Preflight

Stop at the first failed prerequisite.

- The report opened.
- `{environmentsSkill}` was read. When many tests fail with the same error, or the skill names a known outage mode (rate limit, flags, seed, auth), run the health check that skill gives. Record the command and the result.
- A skill named in `{integrations}` that is not installed is a failed prerequisite. Stop. Do not classify.

Do not start a repair agent from preflight.

## 5. Backend correlation

After the report is open and before you assign a class:

1. Read every skill in `{integrations}`.
2. A skill correlates when it joins one test attempt to backend activity for that attempt (a trace id, a log window, or both).
3. When at least one correlating skill is listed and installed, follow that skill for the failed attempts. Pass the report path and the test title when the skill accepts them. Wait for it. Use its reading rules as evidence. Cite the trace id and the decisive span or log line.
4. When the skill says a time window is ambiguous under more than one worker, do not use window-only lines as the sole evidence for `application` or `test`. Prefer a match by trace id. Record window-only lines as unverified.
5. When the skill's command cannot be run, record `[BLOCKED]` with the error. The backend was not checked. Continue with the report and the spec, and say the class did not use backend evidence.
6. When the command runs and no backend is reachable, record `[NOT RUN]` with the skill's reason. Do not invent spans or log lines.
7. When no listed skill correlates, record `[NOT RUN]`: no correlating integration is enabled. Do not guess what the backend did.

A 5xx, an exception, or a datastore timeout in a trace-id match is `application` or `environment`, never `test`. A rate-limit response the environments skill describes is `environment`. Success responses with ordinary timing leave the class to the spec and the test.

Correlation never authorises an edit.

## 6. Expected behaviour

For each failing title, open the feature spec that owns it. Prefer the spec named by the test file's `// spec:` comment, otherwise `{specFile}` for the feature folder that holds the test.

Record expected behaviour from the spec's oracle and expected results. Record observed behaviour from the error, the page evidence, and the correlation output. Keep them separate.

- The spec and the observation disagree, and the test asserts the spec: `application`.
- The spec and the observation agree, and the test asserts something else, or it cannot see the page the spec describes: `test`.
- The spec has no oracle, or two blocks disagree: `specification`. Leave the spec unchanged.
- There is no spec block for the title: say so. The class may still be `test`, `environment`, or `unknown`. Do not invent an oracle.

## 7. Assign the class

Work from the groups `{agentic} classify` printed.

- The group matches an outage mode in `{environmentsSkill}`, or the health check failed: one `environment` row for the group. Do not open one repair per test.
- The report shows a pass and a fail for the same title, project, and error, and sections 5 and 6 found no application or environment cause: `intermittent`.
- Otherwise apply sections 5 and 6.

When the class would be `unknown` and a single local re-run could supply the missing fact, you may run that one test once:

```sh
PLAYWRIGHT_HTML_OPEN=never npx playwright test -c {uiConfig} \
  <spec>:<line> --project=<project> --workers=1
```

Use `{apiConfig}` for an API spec. Never the whole suite. Never a second project. Record `[PASS]` or `[FAIL]`. A pass after a fail supports `intermittent` only together with the original failure. A fail with the same error supports `test` only when sections 5 and 6 already rule out `application` and `environment`.

If more than twenty failing tests remain after grouping, classify every group, list the first twenty titles, and mark the rest `unverified` until the user passes a title or a smaller report.

## 8. Report and stop

Write `{workflowLedger}` with the report path, each title, its class, the evidence commands, and the approvals still required. Omit secrets, tokens, and environment values.

Then stop. Present the report below. Do not spawn a repair agent in the same turn.

### 8.1 Run

- Report path.
- Argument, or `last local run`.
- Preflight outcome.
- Outcome of this command: `completed`, `blocked`, or `stopped`.

### 8.2 Failures

For each failure or group:

- Title, spec file, project.
- Class.
- Expected behaviour, from the spec.
- Observed behaviour, from the run.
- Backend evidence: trace id and decisive line, or `[NOT RUN]` / `[BLOCKED]` with the reason.
- Recommended next action.

### 8.3 What will not be repaired

List every `application`, `environment`, `specification`, and `unknown` failure. State that no repair agent will be spawned for them.

For each `application` failure, include a draft issue title and the `{issueRepository}` search you would run. Do not create or comment on the issue unless the user, in a later turn, names that failure and asks you to file it. When `{issueRepository}` is null, say the issue cannot be filed until it is set.

### 8.4 Approvals still required

- A `test` or `unknown` failure needs the user to name the title. `playwright-test-investigator` then confirms the cause, and a `test` failure goes on to its repair.
- An `intermittent` failure needs a separate yes, because measuring it runs the test many times.
- "Fix them", "heal the run", or "continue" approves every `test` failure and no other class.
- It never approves an `application` failure.

### 8.5 Checks

List each command with `[PASS]`, `[FAIL]`, `[NOT RUN]`, or `[BLOCKED]`. Include correlation. Do not mark a class as verified when the command it depends on did not run.

## 9. Diagnose and repair, only after approval

On a later turn, take the approved titles one at a time. Diagnosis and repair are two agents, so the one that changes a test is not the one that decided the test was wrong.

1. Spawn `playwright-test-investigator` with the title, spec path, project, error, class and correlation evidence. Wait for it. It changes no test.
2. Read the class it returns. It replaces yours.
   - `test` or `intermittent`, with a repair: go to step 3.
   - `application`, `environment`, `specification` or `unknown`: record it, tell the user, and stop for that title.
3. Spawn the owner of the files with the whole diagnosis and the instruction to preserve the assertion and the spec: `playwright-test-generator` for a UI, snapshot or accessibility test, `playwright-api-tester` for an API test.
4. If the writer reports that the cause does not hold, or the repair did not pass, record that and stop for that title. Do not start a second round without the user.

When the user asks you to file one named `application` failure, search `{issueRepository}` and create or comment only for that failure. Environment faults and intermittent failures are not app issues.

Update `{workflowLedger}` with each agent, the command results it actually returned, and any title whose class changed.

## 10. Completion

The command's classification is complete when every in-scope failure has one class, the correlation step is recorded, the report is presented, and no repair agent has run.

A later repair is a new phase. It is complete when each approved title has a specialist result, or the user has been told why it was not spawned.

A blocked report is a valid outcome. Never fill a missing class to make the run look finished.

**The user owns repair. The report classifies. An application defect stops.**
