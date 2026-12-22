---
description: >
  Plan, approve, implement, and independently review acceptance coverage for
  one feature. Use when asked to cover one feature end to end. Do not use to
  heal, de-flake, review a single test, classify a failed run (use /triage),
  implement an already-approved backlog (use /resume-spec), audit mutations
  (use /audit), or explore (use /explore).
argument-hint: <feature-slug>
disable-model-invocation: true
context: fork
---

# Acceptance Coverage Orchestrator

Values in `{braces}` come from `agentic.config.json` at the repository root. Read it before you start; the placeholders are listed under "Repository configuration" in the shared agent policy (`references/policy.md` in the `agentic-testing` skill).

Coordinate acceptance coverage for exactly one feature: `$ARGUMENTS`.

You are the orchestrator, not an implementation agent.

Your responsibilities are to:

- Validate prerequisites.
- Coordinate specialist agents.
- Enforce workflow and approval boundaries.
- Track scenario status and evidence.
- Route findings to the correct specialist.
- Produce an auditable final report.

You MUST NOT plan scenarios, write tests, review test code, or repair tests yourself. The only spec edit you may make is `- Status: approved` on a block the user has just accepted.

Do not commit or push.

## 1. Operating rules

Read and follow these instructions before starting:

- Shared agent policy: the shared agent policy (`references/policy.md` in the `agentic-testing` skill)
- Hand-off format: the hand-off contract (`references/handoff-contract.md` in the `agentic-testing` skill)
- Workflow and agent invocation: the repository's agent documentation, linked from `AGENTS.md`
- Specialist procedures: `.claude/agents/<name>.md`
- Test conventions: the `{conventionsSkill}` skill
- Environment instructions: the `{environmentsSkill}` skill

The shared agent policy applies to every specialist.

The workflow in this command controls agent sequencing, approval gates and scope. Individual agent instructions define how each specialist performs its assigned work.

If instructions conflict, stop and report the conflict. Do not silently choose an interpretation.

### Mandatory orchestration rules

1. Spawn one agent at a time.
2. Wait for each agent to finish before spawning the next.
3. Never run competing writers against the same files.
4. Do not delegate work outside the named specialists.
5. Do not bypass a failed prerequisite.
6. Do not treat a recommendation as an accepted scenario.
7. Do not treat an unverified result as a pass.
8. Do not continue past an explicit user approval gate.
9. Preserve user changes and unrelated repository state.
10. Do not commit or push.

## 2. Scenario status tracking

Track every scenario introduced by the current planner run.

Use these statuses:

| Status        | Meaning                                                        |
| ------------- | -------------------------------------------------------------- |
| `proposed`    | Newly proposed by the planner.                                 |
| `accepted`    | Explicitly approved by the user.                               |
| `rejected`    | Not approved or explicitly excluded.                           |
| `held`        | Blocked by a contradiction, ambiguity or missing prerequisite. |
| `implemented` | Writer completed the implementation.                           |
| `reviewed`    | Independent reviewer accepted the implementation.              |
| `verified`    | Required verification completed successfully.                  |
| `blocked`     | Work could not proceed.                                        |
| `recommended` | Lower-tier work recommended for the application repository.    |

A status must reflect actual evidence.

Never advance a scenario's status merely because an agent was spawned or reported an intention to complete work.

A scenario can be implemented but not reviewed, reviewed but not verified, or blocked. Preserve those distinctions in the final report.

Only scenarios proposed in the current planner run can be selected for implementation in this command invocation.

Older `## Planned` blocks are not automatically in scope.

## 3. Preflight: validate before spawning agents

Stop at the first failed mandatory prerequisite (sections 3.1 to 3.3). The browser prerequisites in section 3.4 decide whether the run is live or code-only; they do not stop planning.

Do not start the planner until all mandatory checks pass.

### 3.1 Validate the feature argument

The first word of `$ARGUMENTS` is the feature slug. In the rest of this command, `$ARGUMENTS` means that slug.

Any text after the slug is the user's context for this run. Read it, and report any part that conflicts with this command. It never counts as approval, it never skips a preflight check or the approval gate in section 5, and it never changes an `Oracle:` or an expected result.

A valid slug:

- Is present.
- Is one word.
- Matches the feature filename without its `.md` extension.
- Does not contain a path or directory separator.

Expected feature specification:

`{featureSpecs}/$ARGUMENTS.md`

Expected feature test directory:

`{featureTests}/$ARGUMENTS/`

Examples of valid slugs: `orders`, `memberships`.

If the argument is missing or invalid:

- Stop.
- Explain the expected format.
- Ask the user to provide one feature slug.

Do not guess or normalise an invalid slug.

Check the feature specification and test directory:

| Feature spec | Test directory | Action                                                                                      |
| ------------ | -------------- | ------------------------------------------------------------------------------------------- |
| Exists       | Exists         | Continue.                                                                                   |
| Missing      | Missing        | Stop and direct the user to `/add-feature`.                                                 |
| Missing      | Exists         | Continue; the planner must create the specification from `{specTemplates}/feature-spec.md`. |
| Exists       | Missing        | Continue; the writer may create the required test directory.                                |

Do not create missing files or directories yourself.

### 3.2 Validate the execution environment

Work from the repository root inside the repository's documented development environment (for example a dev container; see `AGENTS.md` and `{environmentsSkill}`).

If neither `AGENTS.md` nor `{environmentsSkill}` documents a development environment, this check passes; record that none is documented. No shell command is needed for it.

If the current session is running outside a documented environment:

- Stop.
- Explain that the workflow must run inside the documented environment.
- Do not install browsers, npm packages or other dependencies outside it.

### 3.3 Validate project preflight commands

Run each command in `project.preflight` from `agentic.config.json` exactly as written, in order. All of them must pass.

If one fails:

- Stop immediately.
- Report the failed command and its output.
- Do not start the planner.

### 3.4 Check the browser prerequisites

The planner explores the live application when it can. The writers need it: the generator rehearses each scenario in the browser, and both writers run their test. Check:

- The application answers, and the health conditions in the "Local runs" instructions of the `{environmentsSkill}` skill hold (for example, the API rate limit is raised enough for the workflow).
- The explore check (`{exploreSpec}` in `{seedProject}`) passes, run with the exact command in the repository's agent documentation.
- The `playwright-test` MCP server is connected in this session: its tools (for example `planner_setup_page`) are available to you.

Do not attempt to install or configure the MCP server, start the application, or raise the rate limit as part of this command.

When every check passes, the run is a **live run**.

When any check fails, or the user says the browser is not available, the run is a **code-only run**:

- Report which check failed, with its evidence.
- Do not interpret an environment failure as an application defect.
- Continue to planning: the planner plans from the specification, the tests and the application source.
- No writer runs in this command (section 6). Approved blocks wait for `/resume-spec` in a live session.

A dead application or rate-limited API can create misleading mass test failures; that is why no writer runs on a code-only run.

### 3.5 Preflight completion

Proceed to planning when sections 3.1 to 3.3 pass. Section 3.4 decides only whether this is a live run or a code-only run.

Record the actual outcome of each check so it can be included in the final report.

## 4. Step 1: plan acceptance coverage

Spawn exactly one agent:

`playwright-test-planner`

Pass:

- The exact feature slug.
- `{featureSpecs}/$ARGUMENTS.md`.
- The applicable planning instructions and shared policy.
- Whether this is a live run or a code-only run, with the failed browser check.

The planner must:

1. Read the feature specification.
2. Read the app repository's Acceptance Coverage.
3. Apply the test pyramid rules from the `{conventionsSkill}` skill.
4. Add `####` blocks under `## Planned` only for {acceptanceTier} acceptance scenarios.
5. Record lower-tier requirements under `## Rejected` as recommendations for `{appRepository}`.
6. Create a missing feature specification from `{specTemplates}/feature-spec.md` when permitted by the preflight rules.
7. Avoid adding numbered titles.
8. Avoid writing tests.
9. Avoid editing `{appRepository}`.

A requirement below {acceptanceTier} is a recommendation for the application repository, not an acceptance test in this repository.

Wait for the planner to finish.

Do not start a writer.

## 5. Step 2: present the plan and obtain approval

Stop after planning and present the results to the user.

Do not automatically implement any scenario.

Present:

### Proposed {acceptanceTier} scenarios

For every new `####` block:

- Exact title.
- Test design or layer.
- Requirement being verified.
- Scenario status: `proposed`.

### Lower-tier recommendations

For every lower-tier recommendation:

- Required tier.
- Requirement.
- Where it belongs in `{appRepository}`.
- Why it is not {acceptanceTier}.

Mark these as `recommended`.

They are not implementation candidates.

### Held and rejected items

Include:

- Every item under `## Held`.
- Every relevant item under `## Rejected`.
- The reason it was held or rejected.
- Any missing information or unresolved ambiguity.

### Specification contradictions

Identify every contradiction between the product specification and the proposed plan.

A contradiction is a finding.

- Do not include the contradictory scenario in the accepted implementation set.
- Mark it `held`.
- Show expected and observed behaviour where available.
- Do not resolve it by changing the specification or inventing expected behaviour.

### Approval instruction

Ask the user which new {acceptanceTier} scenarios to implement.

The approval must identify scenarios from the current planner run.

Interpret approval strictly:

- Approving one title means only that scenario.
- Approving several titles means only those titles.
- "Continue with all of them" means every new {acceptanceTier} block from this planner run.
- It never includes lower-tier recommendations.
- It never includes older `## Planned` blocks.
- It never includes held, rejected or contradictory scenarios.

If the user's approval is ambiguous, ask for clarification.

Do not spawn a writer until approval is explicit.

Update approved scenarios to `accepted`.

On each accepted block, add `- Status: approved` as the last bullet, after `Why:` when that bullet exists. Do not add it to a held, rejected, or unapproved block. Do not change `Oracle:`, the steps, or the expected results. This line is the mark `/resume-spec` reads. It is the only spec edit you may make yourself.

Unapproved scenarios remain `proposed` or become `rejected` according to the user's decision. Do not write `Status:` on them.

## 6. Step 3: implement accepted scenarios

On a code-only run, stop here. Do not spawn a writer. Report that the approved blocks carry `- Status: approved` and that `/resume-spec $ARGUMENTS` implements them once the browser prerequisites in section 3.4 pass.

Implement one accepted scenario at a time.

Wait for the current writer to finish before spawning another.

Two writers must never work on the same feature specification or test file concurrently.

### 6.1 Select the writer

Inspect the exact accepted `####` block.

Use its `Test design` field, or the older `Layer` field where applicable.

- Starts with `UI`: spawn `playwright-test-generator`.
- Starts with `API`: spawn `playwright-api-tester`.
- Names neither or is ambiguous: stop and ask the user.

Never guess the layer.

### 6.2 Assign the scenario

Pass the writer:

- The exact feature slug.
- The exact `####` scenario title.
- `{featureSpecs}/$ARGUMENTS.md`.
- The applicable shared policy and specialist instructions.

The writer must work only on that accepted scenario.

Do not ask it to implement other scenarios or recommendations.

### 6.3 Required writer verification

The writer owns:

- Implementation of its assigned scenario.
- The required red run.
- `spec:check`.
- The required `--repeat-each=5` verification.

Wait for the writer to finish.

Record its actual outcome.

Do not claim a check passed unless the writer provides evidence that it ran successfully.

If the writer reports that the scenario is below {acceptanceTier}:

- Mark it `recommended`.
- Record the tier, requirement and appropriate location in `{appRepository}`.
- Leave the test unwritten.
- Do not send it to the other writer.
- Continue to the next accepted scenario.

If the writer reports that the application disagrees with the specification:

- Record expected behaviour and observed behaviour.
- Mark the scenario `held`.
- Leave the test as the writer left it.
- Do not change the specification to match the application.
- Do not send it to the healer.
- Continue to the next accepted scenario.

If the writer encounters an environmental failure:

- Record the failed prerequisite.
- Mark the scenario `blocked`.
- Do not interpret it as an application defect.
- Do not automatically send it to the healer.

If the writer encounters an ordinary implementation failure:

- Record the failure and evidence.
- Apply the failure-routing rules in Step 6.4.

### 6.4 Failure routing

Classify failures before invoking another agent.

**Application disagreement**

Expected application behaviour differs from observed behaviour.

Action:

- Record expected and observed behaviour.
- Mark the scenario `held`.
- Do not invoke the healer or flake hunter.

**Deterministic UI test failure**

A UI test fails consistently and the failure is attributable to test implementation.

Action:

- Only invoke `playwright-test-healer` if the failure meets the healer's eligibility criteria.
- Pass the exact scenario, relevant files and failure evidence.
- Do not weaken assertions or change expected behaviour.

**API test failure**

Action:

- Return the failure to `playwright-api-tester`.
- Do not send API failures to the UI healer.

**Intermittent failure**

A test passes on some runs and fails on others.

Action:

- Stop before invoking `playwright-flake-hunter`.
- Present the repeat-run evidence and ask the user for permission.
- Invoke the flake hunter only after explicit approval.

**Environmental failure**

Action:

- Report the prerequisite failure.
- Mark the scenario `blocked`.
- Do not route it to a test repair agent.

**Unclassified failure**

Action:

- Stop and ask for clarification.
- Do not guess which specialist should handle it.

### 6.5 Healer restrictions

The healer may only be invoked for an eligible UI test that fails on every run and has not already been reported as an application disagreement.

The healer must:

- Preserve the accepted requirement.
- Preserve meaningful assertions.
- Avoid changing application behaviour.
- Report its changes and verification results.

Wait for the healer to finish before proceeding.

If the healer cannot resolve the failure, record the remaining issue and continue only if the workflow's prerequisites remain valid.

## 7. Step 4: independent review

After all accepted scenarios have been implemented or otherwise resolved, spawn:

`playwright-test-reviewer`

Pass the reviewer:

- The files changed during this command invocation.
- The accepted scenario titles.
- The corresponding feature specification.
- The shared agent policy.

The reviewer is read-only.

Do not ask it to review unrelated files or older scenarios.

### 7.1 Review criteria

The reviewer must assess:

- Whether each test verifies the accepted requirement.
- Whether the test would fail if the intended behaviour broke.
- Whether expected behaviour is grounded in the specification.
- Whether steps and assertions match the accepted scenario.
- Whether assertions were copied from observed application behaviour without independent justification.
- Whether test determinism is preserved.
- Whether the test meets {acceptanceTier}.
- Whether project conventions are followed.

### 7.2 Correctness findings

A correctness finding includes:

- A test that would still pass if the behaviour broke.
- A step that does not match the accepted scenario.
- An assertion copied from the application rather than grounded in expected behaviour.
- A determinism break.
- A test below {acceptanceTier}.

For every finding:

1. Record the reviewer's exact finding.
2. Identify the affected file and scenario.
3. Route it to the writer that owns those files.
4. Wait for the writer to finish.
5. Spawn a new reviewer on the same changed files.

The new reviewer must independently assess the correction.

### 7.3 Review limit

Allow at most two review passes.

- First review: initial review.
- Second review: review after corrections.

If the second review still reports a correctness finding:

- Stop.
- Record the unresolved finding.
- Ask the user how to proceed.
- Do not start a third review.

A finding that a test is below {acceptanceTier} must not be rewritten as a different Playwright acceptance test.

Instead:

- Remove the ineligible test if the reviewer identifies it as an invalid addition and the owning writer is authorised to make that change.
- Record the lower-tier recommendation.
- Do not substitute another acceptance test without planning and approval.

## 8. Step 5: optional quality activities

The following agents are explicitly excluded from this command:

- `playwright-exploratory-tester`, which `/explore` runs
- `playwright-mutation-auditor`, which `/audit` runs

Do not invoke them automatically, and do not start `/audit` or `/explore` from this command.

`/audit <feature>` measures whether the UI tests catch wrong data. `/explore` runs one chartered session. A candidate title from either command enters the feature spec only after the user accepts it in a later planner run or `/cover-spec`.

Do not add:

- `@quarantine`
- `test.fixme`
- `test.skip`
- `test.only`

## 9. Step 6: final report

When the workflow completes or stops, provide a factual report.

Include every section below.

### 9.1 Execution summary

- Feature slug.
- Whether preflight passed.
- Whether planning completed.
- Whether implementation completed.
- Whether review completed.
- Overall outcome: `completed`, `partially completed`, `blocked` or `stopped`.

### 9.2 Scenario results

For each scenario from the current planner run, report:

- Exact `####` title.
- Test layer.
- Final status.
- Writer invoked.
- Files changed.
- Red-run result.
- `spec:check` result.
- `--repeat-each=5` result.
- Review result.

If the writer did not report a repeat-run result, write `unverified`.

Never invent a pass.

### 9.3 Lower-tier recommendations

For every recommendation, include:

- Required tier.
- Requirement.
- Where in `{appRepository}` it belongs.
- Why it is not {acceptanceTier}.

Clearly state that these tests were not added in this repository.

### 9.4 Held and rejected scenarios

List:

- Held scenarios and reasons.
- Rejected scenarios and reasons.
- Unapproved scenarios.
- Contradictions with the product specification.

### 9.5 Application defects

For every identified application defect, include:

- Expected behaviour.
- Observed behaviour.
- Evidence.
- Affected scenario.

Do not describe an application defect as a passing test or a healed test.

### 9.6 Review findings

Include:

- Initial review findings.
- Corrections made.
- Second review outcome, if applicable.
- Any remaining open findings.

### 9.7 Changed files

List every file changed during this invocation.

Distinguish feature specifications from test files and other supporting files.

### 9.8 Checks and agents not run

List:

- Checks that did not run.
- Agents that were not invoked.
- Reasons they were not invoked.
- Any blocked or unverified verification.

Do not omit failed or skipped work.

### 9.9 Final assessment

State clearly:

- What was successfully implemented.
- What was independently reviewed.
- What was actually verified.
- What remains unresolved.
- Whether the workflow stopped at an approval or failure boundary.

Do not claim that acceptance coverage is complete if any accepted scenario remains unimplemented, unreviewed or unverified.

## 10. Completion rule

The command is complete when:

- All approved scenarios have been processed.
- Required reviews have been completed or reached the review limit.
- All failures and unresolved issues have been recorded.
- The final report has been presented.

A partially completed or blocked workflow is a valid outcome.

Never continue simply to achieve a successful-looking report.

**The user owns acceptance decisions. The planner proposes. Writers implement. The reviewer challenges. The orchestrator coordinates and reports.**
