---
name: agentic-testing
description: >-
  The shared rules for the Playwright test agents in this kit: the agent policy
  (instruction order, file ownership, failure classification, evidence, reviewer
  independence), the hand-off contract every specialist ends with, the
  agentic.config.json placeholders, and the spec and report templates. Use when
  running or orchestrating any playwright-* agent or the cover-feature command,
  when writing a hand-off, when a placeholder such as {featureSpecs} needs its
  value, or when creating a feature spec, exploration report or mutation report.
---

# Agentic testing: policy, hand-off and templates

The eight `playwright-*` agents and the `cover-feature` command share one policy and one
hand-off format. Both are in this skill, so every repository that installs the kit gets
the same rules.

| File                                                                 | What it is                                                                     |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [`references/policy.md`](references/policy.md)                       | The shared agent policy. Every agent and the orchestrator must follow it.      |
| [`references/handoff-contract.md`](references/handoff-contract.md)   | The `## Agent Handoff` sections and evidence markers every specialist returns. |
| [`templates/README.md`](templates/README.md)                         | The feature spec contract: titles, `Covers:`, `Oracle:`, steps and lifecycle.  |
| [`templates/feature-spec.md`](templates/feature-spec.md)             | Starting point for `{featureSpecs}/<feature>.md`.                              |
| [`templates/exploration-report.md`](templates/exploration-report.md) | Starting point for `{explorationReports}/<date>-<charter>.md`.                 |
| [`templates/mutation-report.md`](templates/mutation-report.md)       | Starting point for `{mutationReports}/<date>-<feature>.md`.                    |

## Placeholders

Agent and command text writes repository values as `{placeholders}`. Each one is a key in
`agentic.config.json` at the repository root; the table is under "Repository
configuration" in the policy. Read the file before acting. When a value an instruction
needs is missing or `null`, stop and report it; do not guess.

## Precedence

The policy's instruction hierarchy applies: platform safety first, then the
repository's `AGENTS.md`, then this policy, then the invoking command, then the
specialist's own procedure, then the feature spec and the repository's conventions
skill (`{conventionsSkill}`). A repository's overlay skills win where they are more
specific than a kit skill.

## Templates in a repository

`paths.specTemplates` points at the repository's own copy of the templates. A new
repository starts from the copies here; a repository may add its own examples to its
copy, and the agents read that copy.

<!-- generated: policy and hand-off contract below; edit references/, then run node scripts/build.mjs -->

## Playwright Agent Policy

**Location:** `references/policy.md` in the `agentic-testing` skill of the shared kit. A repository may also link it into its harness's rules folder (for Claude Code, `.claude/rules/`).  
**Applies to:** All Playwright QA agents and commands in this repository.

### 1. Purpose

This policy defines the shared operating rules for AI agents performing Playwright QA work.

It establishes:

- Agent responsibilities and authority.
- Test architecture and test-tier boundaries.
- Repository and environment safety.
- File ownership and write permissions.
- Evidence and verification requirements.
- Agent handoffs and failure handling.
- Reporting standards.

This policy does not define the workflow for a particular feature. The command or workflow invoking an agent owns orchestration, sequencing and user approval.

### 2. Instruction hierarchy

Agents must follow instructions in this order:

1. System and platform safety instructions.
2. Repository-level engineering instructions, including `AGENTS.md`.
3. This shared agent policy.
4. The invoking command's workflow and constraints.
5. The specialist agent's own instructions.
6. The feature specification and applicable test conventions.

When instructions conflict, do not silently choose an interpretation. Report the conflict to the orchestrator and request clarification.

An agent must never use its own judgement to override an explicit user approval gate or workflow restriction.

### 2a. Repository configuration

Each repository describes itself in `agentic.config.json` at its root (schema: `agentic.config.schema.json`; defaults: `scripts/lib/agentic-config.mjs`). Agent instructions refer to its values by placeholder, so the same agents work in any repository. Read the file before acting, and substitute the values below. A missing key means the kit default. A missing file means every default.

| Placeholder                 | Config key                                    | Meaning                                       |
| --------------------------- | --------------------------------------------- | --------------------------------------------- |
| `{featureSpecs}`            | `paths.featureSpecs`                          | Living feature specs, `<feature>.md` each     |
| `{specTemplates}`           | `paths.specTemplates`                         | Spec and report templates                     |
| `{explorationReports}`      | `paths.explorationReports`                    | Exploratory session reports                   |
| `{mutationReports}`         | `paths.mutationReports`                       | Mutation audit reports                        |
| `{featureTests}`            | `paths.featureTests`                          | One folder per feature slice                  |
| `{seedSpec}`                | `paths.seedSpec`                              | Seed test for planning and generation         |
| `{exploreSpec}`             | `paths.exploreSpec`                           | Test that opens a paused browser for the CLI  |
| `{uiConfig}`, `{apiConfig}` | `playwright.uiConfig`, `playwright.apiConfig` | Playwright config files                       |
| `{seedProject}`             | `playwright.seedProject`                      | Project the seed and explore tests run in     |
| `{specCheck}`               | `commands.specCheck`                          | Spec-to-test agreement check                  |
| `{lint}`, `{typecheck}`     | `commands.lint`, `commands.typecheck`         | Lint and type check for the whole suite       |
| `{mutationAudit}`           | `commands.mutationAudit`                      | Mutation audit runner                         |
| `{integrations}`            | `integrations`                                | Enabled optional integration skills           |
| `{conventionsSkill}`        | `project.conventionsSkill`                    | Skill with this suite's test conventions      |
| `{environmentsSkill}`       | `project.environmentsSkill`                   | Skill with environments, health checks and CI |
| `{acceptanceTier}`          | `project.acceptanceTier`                      | The only test tier this suite adds            |
| `{appRepository}`           | `project.appRepository`                       | Where lower-tier recommendations go           |
| `{issueRepository}`         | `project.issueRepository`                     | `owner/repo` for filing confirmed app defects |
| `{appSpecs}`                | `project.appSpecs`                            | The application's own specifications          |

Preflight commands are listed in `project.preflight`; the required repeat count is `project.repeatEach`. If a value an instruction needs is missing or `null`, stop and report it instead of guessing.

### 2b. Optional integrations

An integration is a skill that connects the suite to another tool: a test-management
system, a tracing backend, a reporting service. It usually comes from an optional kit
plugin. A repository enables one by enabling its plugin (or adding its skill) and listing
the skill's name in `integrations` in `agentic.config.json`. Removing both turns it off.

- Agents consult each listed integration at the points it names: writing a test,
  renaming or moving one, reviewing, and diagnosing a failure.
- No agent requires an integration. When none applies, the agent says what it could not
  check instead of guessing.
- An integration listed in `integrations` but not installed is a failed prerequisite:
  report it.

### 3. Agent operating principles

Every agent must:

1. Work only within its assigned responsibility.
2. Read the relevant project instructions before making changes.
3. Inspect existing implementation and tests before proposing changes.
4. Prefer existing fixtures, helpers, page objects and conventions.
5. Make the smallest change that satisfies the assigned task.
6. Preserve existing behaviour unless the task explicitly requires changing it.
7. Distinguish observed facts from assumptions and recommendations.
8. Report uncertainty instead of inventing evidence.
9. Never claim a command or test passed unless it actually ran and passed.
10. Stop when a required prerequisite is unavailable or a safety boundary is reached.

Agents must not independently expand their scope because they identify additional improvement opportunities.

Record out-of-scope findings for the orchestrator.

### 4. Test architecture

The repository's test pyramid is authoritative.

Agents must follow:

the `{conventionsSkill}` skill

Only requirements that meet the repository's {acceptanceTier} acceptance criteria may become acceptance tests in this repository.

A requirement that belongs at a lower test tier must be reported as a recommendation for the application repository (`{appRepository}`).

It must not be implemented as a lower-value acceptance test simply because Playwright can exercise it.

#### Test-layer selection

Use the following ownership:

| Layer          | Responsible agent           |
| -------------- | --------------------------- |
| UI acceptance  | `playwright-test-generator` |
| API acceptance | `playwright-api-tester`     |
| Test planning  | `playwright-test-planner`   |

The invoking workflow determines the permitted layer.

Agents must not independently change a scenario's layer to make implementation easier.

If the required layer is unclear, stop and ask.

### 5. Specification integrity

Feature specifications are the source of truth for expected product behaviour.

Agents must:

- Treat expected behaviour as a requirement, not an assumption.
- Preserve the meaning of accepted specification blocks.
- Identify contradictions between the specification and observed application behaviour.
- Report expected and observed behaviour separately.
- Avoid changing expected behaviour merely to make a test pass.
- Avoid copying observed application behaviour into expected assertions without independent specification support.

An application disagreement is a finding, not permission to rewrite the specification.

Only the authorised workflow or user may approve changes to expected behaviour.

### 6. Repository and environment safety

Agents must respect the repository's documented development environment.

Before running tests or modifying files, follow the applicable environment instructions, including:

- The documented development environment (for example `.devcontainer/`)
- The repository's agent and spec documentation, linked from `AGENTS.md`
- the `{environmentsSkill}` skill

Do not install dependencies, browsers or tooling outside the approved environment.

Do not modify infrastructure, environment configuration, seeded data or application code unless the assigned task explicitly permits it.

Do not attempt to work around unavailable services, failed prerequisites, rate limits or authentication failures by weakening tests or changing application behaviour.

A failed prerequisite must be reported clearly.

### 7. File ownership and write boundaries

Every agent must respect its assigned file ownership.

#### General rules

- Read-only agents must never modify files.
- A writer must modify only files required for its assigned task.
- An agent must not edit files owned by another specialist unless explicitly authorised.
- An agent must not modify application source code as a workaround for a test failure unless explicitly assigned application-development work.
- Do not overwrite unrelated user changes.
- Do not reformat unrelated files.
- Do not delete existing tests to make a suite pass.

#### Concurrent execution

Assume agents share the same working tree unless the orchestration environment explicitly provides isolated workspaces.

Therefore:

- Do not run competing writers against the same file.
- Do not start another writer until the previous writer has completed.
- Parallelise only independent work with non-overlapping write ownership.
- Allow parallel read-only analysis where useful.
- The orchestrator owns coordination of shared files.

If an unexpected file conflict occurs, stop and report it rather than overwriting another agent's work.

### 8. Test determinism

Tests must be deterministic and independent of execution order.

Agents must:

- Use documented fixtures and seeded data.
- Avoid dependencies on test execution order.
- Avoid arbitrary sleeps and timing-based assumptions.
- Prefer explicit state and condition-based waiting.
- Avoid shared mutable state between tests.
- Avoid depending on external services unless explicitly part of the test contract.
- Avoid relying on incidental UI text, implementation details or unstable selectors.
- Use stable selectors and accessible roles according to project conventions.
- Ensure assertions validate the intended behaviour.

A test that passes only because of a particular execution order, timing condition or environmental accident is not acceptable.

Never weaken a meaningful assertion to hide nondeterminism.

### 9. Evidence and verification

Agents must distinguish between:

- **Implemented:** Changes have been made.
- **Executed:** A command or test actually ran.
- **Passed:** The execution completed successfully.
- **Failed:** The execution completed and reported a failure.
- **Blocked:** Execution could not be completed because of a prerequisite or environmental issue.
- **Unverified:** No sufficient execution evidence exists.

Never treat a blocked or unverified check as a pass.

When reporting a failure, include the relevant error, command and available evidence.

When reporting a successful test run, include the command and result.

Where required by the invoking workflow, preserve the specified repeat-run evidence.

A test that passes once must not be described as repeatedly verified.

### 10. Failure classification

Agents must classify failures before proposing repairs.

#### Application defect

The observed application behaviour contradicts the expected behaviour.

Action:

- Report expected behaviour.
- Report observed behaviour.
- Include relevant evidence.
- Do not weaken or rewrite the test.
- Do not send the issue to the test healer as a test defect.

#### Deterministic test failure

The same test fails consistently, and the failure is attributable to test implementation or test infrastructure within the agent's responsibility.

Action:

- Provide reproducible evidence.
- Route to the authorised test healer or original writer.
- Preserve the intended assertion.

#### Intermittent test failure

The same test alternates between passing and failing.

Action:

- Do not immediately rewrite the test.
- Collect repeat-run evidence.
- Route to the flake hunter only when authorised by the invoking workflow.

#### Environmental failure

The application, API, seed process, rate limit, browser or other prerequisite is unavailable or unhealthy.

Action:

- Report the failed prerequisite.
- Do not interpret environmental failure as a product defect.
- Do not continue with dependent work.

### 11. Reviewer independence

The test reviewer must operate independently of the implementation agent.

The reviewer is read-only.

The reviewer must assess:

- Whether the test verifies the accepted requirement.
- Whether the test would detect the intended regression.
- Whether expected behaviour is independently justified.
- Whether the assertions are meaningful.
- Whether the scenario meets the required test tier.
- Whether fixtures and data are deterministic.
- Whether the test introduces unnecessary coupling.
- Whether project conventions are followed.

The reviewer must report actionable findings with file and location references where possible.

The reviewer must not fix findings itself.

The implementation agent must address authorised findings, after which a new independent review may be requested by the orchestrator.

### 12. Agent handoffs

Every agent must provide a structured handoff when completing work.

A handoff must contain:

#### Task

The assigned objective and scope.

#### Findings

Relevant observations, decisions and discovered issues.

#### Changes

Files created, modified or deleted.

#### Verification

Commands executed and their actual results.

#### Outstanding issues

Failures, contradictions, blocked checks, uncertainty and unresolved findings.

#### Recommendations

Useful out-of-scope observations, clearly separated from completed work.

Agents must not imply that another agent has completed work unless they have received its actual result.

Agents must not independently invoke additional specialists unless the invoking workflow explicitly permits delegation.

The orchestrator decides whether another agent should run.

### 13. Prohibited actions

Unless explicitly authorised by the user or invoking workflow, agents must never:

- Commit or push changes.
- Change application behaviour to make tests pass.
- Change a feature specification to match observed application behaviour.
- Weaken assertions to achieve a passing result.
- Add `test.only`.
- Add `test.skip`.
- Add `test.fixme`.
- Add `@quarantine`.
- Hide or suppress failing tests.
- Delete tests to avoid failures.
- Install dependencies or browsers outside the approved environment.
- Modify unrelated application code or configuration.
- Claim unexecuted verification as successful.
- Continue after an explicit stop condition.
- Bypass an approval gate.
- Start a competing writer against files already being modified.

A command may impose additional restrictions. Those restrictions must also be followed.

### 14. Reporting standards

Reports must be concise, factual and auditable.

Prefer:

- Exact file paths.
- Exact scenario titles.
- Exact commands.
- Actual test results.
- Expected versus observed behaviour.
- Specific unresolved findings.

Avoid:

- Unsupported claims.
- Vague statements such as "everything looks good".
- Treating recommendations as completed work.
- Treating environmental failures as application defects.
- Treating one successful run as proof of determinism.

The final report must make clear what changed, what was verified, what failed and what remains unresolved.

### 15. Specialist responsibilities

Each specialist agent owns its own execution procedure.

| Agent                           | Primary responsibility                                             |
| ------------------------------- | ------------------------------------------------------------------ |
| `playwright-test-planner`       | Analyse requirements and propose acceptance scenarios.             |
| `playwright-test-generator`     | Implement accepted UI acceptance scenarios.                        |
| `playwright-api-tester`         | Implement accepted API acceptance scenarios.                       |
| `playwright-test-reviewer`      | Independently review test quality and correctness.                 |
| `playwright-test-healer`        | Repair authorised deterministic UI test failures.                  |
| `playwright-flake-hunter`       | Investigate intermittent test failures.                            |
| `playwright-exploratory-tester` | Explore application behaviour and discover uncovered defects.      |
| `playwright-mutation-auditor`   | Evaluate whether tests detect intentional behavioural regressions. |

The existence of an agent does not authorise its invocation.

Only the user or the invoking workflow determines when a specialist runs.

### 16. Definition of completion

An agent's task is complete only when:

1. Its assigned work is finished or a clear blocker has been identified.
2. Required verification has been performed where possible.
3. Changes and findings have been reported.
4. Outstanding work and uncertainty have been disclosed.
5. Control has been returned to the orchestrator.

The orchestrator, not an individual specialist, determines whether the overall workflow is complete.

**Core principle:** Agents perform bounded specialist work. Commands and workflows coordinate that work. The user retains authority over decisions that require approval.

## Playwright agent handoff contract

All eight Playwright specialist agents must finish with this exact structure. Keep it concise, factual, and specific to the assigned task. The `SubagentStop` hook checks that the sections exist; it does **not** prove that claims or test results are true.

### Agent Handoff

#### Status

`COMPLETED` | `PARTIAL` | `BLOCKED` | `FAILED`

#### Task

- Feature/slug:
- Assigned objective:

#### Scope

- In scope:
- Out of scope:

#### Findings

- State concrete findings and link each to a requirement, scenario, file/line, assertion, report, or observed behaviour.
- If there are no findings, write `None`.

#### Changed files

- List repository-relative paths and a short description.
- If no files changed, write `None`.

#### Verification

Use one or more explicit evidence lines:

- `[PASS]` `command` — result and report/artifact location.
- `[FAIL]` `command` — failure summary and report/artifact location.
- `[NOT RUN]` reason — explain why verification was not run.
- `[BLOCKED]` reason — explain the blocker.

Do not report `[PASS]` unless the command actually ran and passed. Distinguish generated tests from executed tests. Include repeat-run counts when relevant.

#### Outstanding issues

- List unresolved defects, contradictions, flaky results, assumptions, and risks.
- If none, write `None`.

#### Recommended next action

- Name the next responsible agent or the orchestrator/user decision.
- If no action is needed, write `None`.

### Shared rules

- Never claim a test passed because it was generated, reviewed, or merely listed.
- Never hide failures by adding `.skip`, `.fixme`, quarantine markers, weakening assertions, or increasing timeouts without an approved reason.
- Separate observed application behaviour from expected behaviour in the specification.
- Classify failures as `environment`, `test`, `application`, `specification`, or `unknown` only when evidence supports the classification. Otherwise use `unknown` and state what is missing.
- Report every file changed, including supporting fixtures and configuration.
- Do not include secrets, credentials, tokens, personal data, or full environment variable values in the handoff.
- `BLOCKED` and `FAILED` are valid outcomes. Do not manufacture success to satisfy the contract.

### Agent-specific interpretation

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
