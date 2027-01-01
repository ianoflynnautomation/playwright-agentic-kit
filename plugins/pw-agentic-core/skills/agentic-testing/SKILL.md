---
name: agentic-testing
description: >-
  Shared rules for this kit's Playwright test agents: instruction order, write
  ownership, failure classes, evidence, prohibited actions, the hand-off contract and
  agentic.config.json placeholders. Use when running any playwright-* agent or kit
  command, writing a hand-off, or resolving a placeholder.
---

# Agentic testing: policy and hand-off

Every `playwright-*` agent and every kit command follows this skill. The agents have it
preloaded. The generated part below is what an agent needs on a run. The full policy, for
people and for a repository that links it into its rules folder, is in
[`references/policy.md`](references/policy.md). The hand-off format's source is
[`references/handoff-contract.md`](references/handoff-contract.md).

Agent and command text writes a repository's values as `{placeholders}`. Read
`agentic.config.json` at the repository root before you act, and use the table under
"Repository configuration" to find each value. Do not guess a missing one: that section says
which may be `null` and what `null` means.

A repository's own skills win over a kit skill where they are more specific.

| Template                                                       | Starting point for                      |
| -------------------------------------------------------------- | --------------------------------------- |
| [`templates/README.md`](templates/README.md)                   | The feature spec contract and lifecycle |
| [`templates/feature-spec.md`](templates/feature-spec.md)       | `{specFile}`           |
| [`templates/mutation-report.md`](templates/mutation-report.md) | `{mutationReports}/<date>-<feature>.md` |

A repository keeps its own copy at `paths.specTemplates`, and the agents read that copy.

<!-- generated: operative policy sections and hand-off contract below; edit references/, then run node scripts/build.mjs -->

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

Each repository describes itself in `agentic.config.json` at its root (schema: `agentic.config.schema.json`; defaults: `lib/agentic-config.mjs` in the core plugin). Agent instructions refer to its values by placeholder, so the same agents work in any repository. Read the file before acting, and substitute the values below. A missing key means the kit default. A missing file means every default.

| Placeholder                 | Config key                                    | Meaning                                                     |
| --------------------------- | --------------------------------------------- | ----------------------------------------------------------- |
| `{featureSpecs}`            | `paths.featureSpecs`                          | Folder of the living feature specs                          |
| `{specFile}`                | `paths.featureSpecs` + `paths.specFile`       | One feature's spec, `<feature>.md` by default               |
| `{feature}`                 | none                                          | The feature slug a command takes; it fills `paths.specFile` |
| `{featureTasks}`            | `paths.featureTasks`                          | Phased-command task lists, one per feature                  |
| `{specTemplates}`           | `paths.specTemplates`                         | Spec and report templates                                   |
| `{explorationReports}`      | `paths.explorationReports`                    | Exploratory session reports                                 |
| `{mutationReports}`         | `paths.mutationReports`                       | Mutation audit reports                                      |
| `{featureTests}`            | `paths.featureTests`                          | One folder per feature slice                                |
| `{uiSources}`               | `paths.uiSources`                             | UI page objects and fixtures                                |
| `{apiSources}`              | `paths.apiSources`                            | API clients. Protected paths still apply.                   |
| `{sharedTests}`             | `paths.sharedTests`                           | Cross-cutting test folders writers may use                  |
| `{seedSpec}`                | `paths.seedSpec`                              | Seed test for planning and generation                       |
| `{exploreSpec}`             | `paths.exploreSpec`                           | Test that opens a paused browser for the CLI                |
| `{uiConfig}`, `{apiConfig}` | `playwright.uiConfig`, `playwright.apiConfig` | Playwright config files                                     |
| `{seedProject}`             | `playwright.seedProject`                      | Project the seed and explore tests run in                   |
| `{testProject}`             | `playwright.testProject`                      | Default project for one-test runs                           |
| `{authState}`               | `paths.authState`                             | Saved sign-in state. Never read or write it.                |
| `{workflowLedger}`          | `paths.workflowLedger`                        | Workflow state kept across compaction                       |
| `{specCheck}`               | `commands.specCheck`                          | Spec-to-test agreement check                                |
| `{lint}`, `{typecheck}`     | `commands.lint`, `commands.typecheck`         | Lint and type check for the whole suite                     |
| `{mutationAudit}`           | `commands.mutationAudit`                      | Mutation audit runner                                       |
| `{agentic}`                 | `commands.agentic`                            | Scenario status, approval, evidence, the gate               |
| `{integrations}`            | `integrations`                                | Enabled optional integration skills                         |
| `{conventionsSkill}`        | `project.conventionsSkill`                    | Skill with this suite's test conventions                    |
| `{scenarioStyle}`           | `practices.scenarioStyle`                     | Skill for scenario wording (or `null`)                      |
| `{specSource}`              | `practices.specSource`                        | Skill for the product spec format                           |
| `{environmentsSkill}`       | `project.environmentsSkill`                   | Skill with environments, health checks and CI               |
| `{acceptanceTier}`          | `project.acceptanceTier`                      | The only test tier this suite adds                          |
| `{appRepository}`           | `project.appRepository`                       | Where lower-tier recommendations go                         |
| `{issueRepository}`         | `project.issueRepository`                     | `owner/repo` for filing confirmed app defects               |
| `{appSpecs}`                | `project.appSpecs`                            | The application's own specifications                        |

Preflight commands are listed in `project.preflight` (missing means none); the required repeat count is `project.repeatEach`. If a value an instruction needs is missing or `null`, stop and report it instead of guessing.

Seven values are optional, and `null` means the repository has none:

- `{conventionsSkill}` or `{environmentsSkill}` is `null`: the repository has no overlay skill of that kind. Follow `AGENTS.md`, the repository's own documentation and the kit's skills instead, and do not stop. Where an instruction needs a fact only that skill would give (for example, a health check), say in the hand-off that it was not available.
- `{appRepository}` is `null`: make the lower-tier recommendation anyway, and say "the application repository" for its location.
- `{issueRepository}` is `null`: do not file an issue. Report a confirmed application defect in the hand-off.
- `{appSpecs}` is `null`: there is no separate application specification. Use the feature spec and the application source.
- `{scenarioStyle}` is `null`: word scenarios neutrally. A title states one observable behaviour of one actor; steps are actions; each expected result is one observation; nothing names a selector, URL or implementation detail. Follow `AGENTS.md` and `{conventionsSkill}` where they say more.
- `{specSource}` is `null`: read a product specification by its own headings. Take each acceptance criterion with the id the document gives it, and treat one the document marks withdrawn, removed or superseded as withdrawn.

The kit prescribes no scenario style, spec format, design pattern or tag scheme. Those choices belong to the repository: a skill it names in `practices`, its `{conventionsSkill}`, or `AGENTS.md`.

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

An approval is a record in `paths.approvals`: a hash of the scenario's title, `Covers:`, oracle, steps and expected results. Editing any of them ends it. `{agentic} approve` records the user's decision, and only an invoking command runs it, for a scenario the user named. No agent edits that folder, and no agent runs `{agentic} accept`, `revoke` or `migrate`.

When the application contradicts an approved scenario, the invoking command runs `{agentic} hold <slug> <id> --reason "<observed, and the issue if there is one>"`. It writes `- Status: held` in the block, so the spec, `{agentic} status` and the coverage file all show that the behaviour does not work yet. Only that line says a scenario is held. `{workflowLedger}` holds notes from earlier sessions and can be out of date: check a note against `{agentic} status` before you rely on it, and correct it. The approval and the test stay as they are. No specialist runs it. After the fix, end the hold in this order: break the assertion on purpose and run `{agentic} prove --red`, restore it and run `{agentic} prove --green`, then run `{agentic} release`. A red run that the application's defect caused does not count: it does not show that the test notices a broken assertion.

### 7. File ownership and write boundaries

Every agent must respect its assigned file ownership.

Run one shell command per call. The hooks refuse chaining (`;`, `&&`), redirects and command substitution from a specialist, so a combined command runs nothing. Independent calls can go out together in one turn.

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

A red run and a repeat run count only when `{agentic} prove` recorded them. Quote its `RED` or `GREEN` line. `NOT PROVEN` is a failure to report, not a message to work around.

### 10. Failure classification

Agents must classify failures before proposing repairs.

#### Application defect

The observed application behaviour contradicts the expected behaviour.

Action:

- Report expected behaviour.
- Report observed behaviour.
- Include relevant evidence.
- Do not weaken or rewrite the test.
- Do not route it to a repair as a test defect.

#### Deterministic test failure

The same test fails consistently, and the failure is attributable to test implementation or test infrastructure within the agent's responsibility.

Action:

- Provide reproducible evidence.
- Have `playwright-test-investigator` confirm the cause, then route its diagnosis to the writer that owns the file.
- Preserve the intended assertion.

#### Intermittent test failure

The same test alternates between passing and failing.

Action:

- Do not immediately rewrite the test.
- Collect repeat-run evidence.
- Route to `playwright-test-investigator` only when authorised by the invoking workflow. The writer that owns the file makes the repair.

#### Environmental failure

The application, API, seed process, rate limit, browser or other prerequisite is unavailable or unhealthy.

Action:

- Report the failed prerequisite.
- Do not interpret environmental failure as a product defect.
- Do not continue with dependent work.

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

Do not report `[PASS]` unless the command actually ran and passed. Distinguish generated tests from executed tests. Include repeat-run counts when relevant.

### Shared rules

- Never claim a test passed because it was generated, reviewed, or merely listed.
- Never hide failures by adding `.skip`, `.fixme`, quarantine markers, weakening assertions, or increasing timeouts without an approved reason.
- Separate observed application behaviour from expected behaviour in the specification.
- Classify failures as `application`, `test`, `intermittent`, `environment`, `specification`, or `unknown` only when evidence supports the classification. Otherwise use `unknown` and state what is missing.
- Report every file changed, including supporting fixtures and configuration.
- Do not include secrets, credentials, tokens, personal data, or full environment variable values in the handoff.
- `BLOCKED` and `FAILED` are valid outcomes. Do not manufacture success to satisfy the contract.

### Agent-specific interpretation

| Agent                           | Findings should focus on                                                                                           | Verification evidence                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `playwright-test-planner`       | Requirement traceability, scenario coverage, assumptions, approval-needed decisions                                | Spec validation, if run; otherwise `[NOT RUN]`             |
| `playwright-test-generator`     | Generated scenarios, assertions, fixtures, traceability                                                            | Exact test command and result; clearly say if not executed |
| `playwright-api-tester`         | API status/schema/filters/paging/order/get-by-id behaviour                                                         | API acceptance command, report, repeat count if run        |
| `playwright-test-reviewer`      | Defects, missing coverage, weak assertions, maintainability risks                                                  | Files/lines and rationale; review is not test execution    |
| `playwright-test-investigator`  | Class, cause, failure rate, the repair to make and who makes it; for an audit, gaps and killed or survived mutants | `measure` result, traces, audit command                    |
| `playwright-exploratory-tester` | Observed workflows, unexpected behaviour, evidence                                                                 | Environment/seed details and reproducible steps            |
