---
name: agentic-testing
description: >-
  Shared rules for this kit's Playwright test agents: instruction order,
  agentic.config.json placeholders and defaults, write scopes, what the hooks refuse,
  evidence, failure classes, prohibited actions and the hand-off contract. Use when
  running any playwright-* agent or kit command, writing a hand-off, or resolving a
  placeholder.
user-invocable: false
---

# Agentic testing: policy and hand-off

Every `playwright-*` agent and every kit command follows this skill. The agents have it
preloaded. Commands also load the `agentic-orchestration` skill, which holds the rules for
coordinating specialists; a specialist doesn't need it.

Agent and command text writes a repository's values as `{placeholders}`. Read
`agentic.config.json` at the repository root before you act, and use the tables under
"Repository configuration" below for each value and its default.

Generated below from [`references/policy.md`](references/policy.md) (the full policy, for
people) and [`references/handoff-contract.md`](references/handoff-contract.md).

| Template | Starting point for |
| --- | --- |
| [`templates/README.md`](templates/README.md) | The feature spec contract and lifecycle |
| [`templates/feature-spec.md`](templates/feature-spec.md) | `{specFile}` |
| [`templates/mutation-report.md`](templates/mutation-report.md) | `{mutationReports}/<date>-<feature>.md` |

A repository keeps its own copy of the templates at `{specTemplates}`, and the agents read
that copy.

<!-- generated: operative policy sections and hand-off contract below; edit references/, then run node scripts/build.mjs -->

### Instruction order

Follow instructions in this order:

1. System and platform safety instructions.
2. The repository's engineering instructions: `AGENTS.md`, `CLAUDE.md`.
3. This policy, and the kit's hooks, which enforce part of it.
4. The invoking command's workflow and constraints.
5. The specialist agent's own instructions.
6. The repository's own skills (`{conventionsSkill}`, `{scenarioStyle}`, and others `AGENTS.md` lists), then the kit's practice skills (`test-design`, `test-data`, `network-mocking` and the rest). A repository skill wins over a kit skill where it is more specific. Where a practice skill suggests something this policy forbids, for example marking a known bug with `test.fail()`, this policy wins: report it instead.
7. The feature specification. It is the source of truth for what the product should do, not for how you work.

When instructions conflict, don't choose an interpretation silently. Report the conflict and ask. Never use your own judgement to override an explicit user approval gate or workflow restriction.

### Repository configuration

Each repository describes itself in `agentic.config.json` at its root. Agent and command text writes its values as `{placeholders}`, so the same agents work in any repository. Read the file before acting. A missing key takes the default below; a missing file means every default.

| Placeholder | Config key | Default | Meaning |
| --- | --- | --- | --- |
| `{featureSpecs}` | `paths.featureSpecs` | `specs/features` | Living feature specs |
| `{specFile}` | `paths.featureSpecs` + `paths.specFile` | `specs/features/{feature}.md` | One feature's spec |
| `{feature}` | none | | The feature slug a command takes |
| `{featureTasks}` | `paths.featureTasks` | `specs/tasks` | Phased-command task lists |
| `{specTemplates}` | `paths.specTemplates` | `specs/templates` | Spec and report templates |
| `{explorationReports}` | `paths.explorationReports` | `specs/exploration` | Exploration reports |
| `{mutationReports}` | `paths.mutationReports` | `specs/mutation` | Mutation audit reports |
| `{featureTests}` | `paths.featureTests` | `tests/features` | One folder per feature slice |
| `{uiSources}` | `paths.uiSources` | `src/ui` | UI page objects and fixtures |
| `{apiSources}` | `paths.apiSources` | `src/api` | API clients |
| `{sharedTests}` | `paths.sharedTests` | `[]` | Cross-cutting test folders |
| `{seedSpec}` | `paths.seedSpec` | `tests/seed.spec.ts` | Seed test for planning and generation |
| `{exploreSpec}` | `paths.exploreSpec` | `tests/agents/explore.spec.ts` | Opens a paused browser for the CLI |
| `{uiConfig}`, `{apiConfig}` | `playwright.uiConfig`, `playwright.apiConfig` | `playwright.config.ts` | Playwright config files |
| `{seedProject}` | `playwright.seedProject` | `chromium` | Project for the seed and explore tests |
| `{testProject}` | `playwright.testProject` | `chromium` | Default project for one-test runs |
| `{authState}` | `paths.authState` | `playwright/.auth` | Saved sign-in state: never read or write it |
| `{workflowLedger}` | `paths.workflowLedger` | `.agentic/state.md` | Workflow notes kept across compaction |
| `{specCheck}` | `commands.specCheck` | `npm run spec:check` | Spec-to-test agreement check |
| `{lint}`, `{typecheck}` | `commands.lint`, `commands.typecheck` | `npm run lint`, `npm run typecheck` | Lint and type check |
| `{mutationAudit}` | `commands.mutationAudit` | `npm run mutation:audit` | Mutation audit runner |
| `{agentic}` | `commands.agentic` | `npm run agentic --` | Scenario status, evidence, the gate |
| `{integrations}` | `integrations` | `[]` | Enabled integration skills |
| `{conventionsSkill}` | `project.conventionsSkill` | `null` | Skill with this suite's test conventions |
| `{scenarioStyle}` | `practices.scenarioStyle` | `null` | Skill for scenario wording |
| `{specSource}` | `practices.specSource` | `null` | Skill for the product spec format |
| `{environmentsSkill}` | `project.environmentsSkill` | `null` | Skill with environments and health checks |
| `{acceptanceTier}` | `project.acceptanceTier` | `acceptance` | The only test tier this suite adds |
| `{appRepository}` | `project.appRepository` | `null` | Where lower-tier recommendations go |
| `{issueRepository}` | `project.issueRepository` | `null` | `owner/repo` for confirmed app defects |
| `{appSpecs}` | `project.appSpecs` | `null` | The application's own specifications |

Other keys are referred to by name:

| Key | Default | Meaning |
| --- | --- | --- |
| `paths.approvals` | `specs/approvals` | Approval records. Only `{agentic}` writes them |
| `paths.evidence` | `.agentic/evidence` | Red and green runs recorded by `{agentic} prove` |
| `project.repeatEach` | `5` | Repeat count a new test must pass |
| `project.preflight` | `[]` | Commands that must pass before the planner starts |
| `project.productionHosts` | `[]` | Hosts no agent may test or open |
| `project.issueLabel` | `null` | Label for a filed defect; `null` files without one |
| `protectedPaths` | `[]` | Globs no agent may edit, on top of the kit's list |
| `commands.format` | `null` | Formatter run on written files; `null` uses Prettier when installed |
| `specCheck.testFile` | `\.spec\.[cm]?tsx?$` | File names that hold tests |
| `specCheck.stepAgreement` | `strict` | `strict`: a block's steps equal its test's `test.step` titles |
| `specCheck.requirementId` | `null` | Requirement id pattern; `null` means `#142` or `group/project#142` |
| `specCheck.coverage` | `null` | Coverage JSON path; `null` writes none |

The defaults come from `lib/agentic-config.mjs` in the core plugin, at this skill's version.

Every `null` default is optional: the repository has none. What to do instead:

- `{conventionsSkill}` or `{environmentsSkill}`: follow `AGENTS.md`, the repository's docs and the kit's skills instead, and carry on. If an instruction needs a fact only that skill gives (a health check, say), say in the hand-off that it wasn't available.
- `{appRepository}`: still make a lower-tier recommendation, and call the location "the application repository".
- `{issueRepository}`: don't file issues; report a confirmed defect in the hand-off.
- `{appSpecs}`: use the feature spec and the application source.
- `{scenarioStyle}`: word scenarios neutrally. A title states one observable behaviour of one actor; steps are actions; each expected result is one observation; nothing names a selector, URL or implementation detail. Follow `AGENTS.md` and `{conventionsSkill}` where they say more.
- `{specSource}`: read a product specification by its own headings. Take each acceptance criterion with the id the document gives it, and treat one the document marks withdrawn, removed or superseded as withdrawn.

Any other value an instruction needs that is empty or invalid: stop and report it instead of guessing. An invalid config also makes the hooks refuse edits until it is fixed.

The kit prescribes no scenario style, spec format, design pattern or tag scheme. Those choices belong to the repository: a skill it names in `practices`, its `{conventionsSkill}`, or `AGENTS.md`.

### Optional integrations

An integration is a skill that connects the suite to another tool: a test-management system, a tracing backend, a reporting service. A repository enables one by enabling its plugin (or adding its skill) and listing the skill's name in `integrations`.

- Consult each listed integration at the points it names: writing a test, renaming or moving one, reviewing, and diagnosing a failure.
- No agent requires an integration. When none applies, say what you could not check instead of guessing.
- An integration listed in `integrations` but not installed is a failed prerequisite: report it.

### Working rules

- **Stay inside your assignment.** Make the smallest change that does the task, and prefer the repository's existing fixtures, helpers and page objects. Record anything else you notice under Outstanding issues instead of acting on it: a reviewer can only check the change it was asked to check.
- **Keep the layer you were given.** The command decides whether a scenario is UI or API. Never move a scenario to another layer to make it easier. If the layer is unclear, stop and ask.
- **This suite adds `{acceptanceTier}` tests only.** A rule that belongs at a lower tier becomes a recommendation for `{appRepository}`, following the pyramid rule in `{conventionsSkill}` or `AGENTS.md`. It is not implemented here just because Playwright can exercise it.
- **Work inside the documented environment** (`AGENTS.md`, `{environmentsSkill}`, `.devcontainer/`). Never change infrastructure, environment configuration or seeded data. A missing service, failed sign-in or rate limit is reported, not worked around.
- **Separate facts from assumptions**, and report uncertainty instead of filling the gap.

### What the hooks refuse

In Claude Code (and Grok) the kit's hooks refuse these, whatever the prompt says. In other tools nothing enforces them, so follow them yourself. A refusal names the rule: change your approach rather than retrying a variant.

| Refused | Why |
| --- | --- |
| More than one command per call: `;`, `&&`, redirects, command substitution | Each command is checked alone. Send independent calls together in one turn |
| Commands outside your agent's list. The read commands are `head`, `tail`, `wc`, `sort`, `cut`, `grep`, `rg`, `ls`, `cat`, `uniq`; writers and the investigator add the configured commands and `npx playwright test`; the investigator and the explorer add `npx playwright cli`. The planner has no shell | Each agent gets only what its job needs. There is no `find`: use `rg --files` or `ls` |
| Writes outside the scope your agent file names | Whoever judges a test must not be the one who changes it |
| A path or command naming `.env*` (other than `.env.example`) or `{authState}` | Secrets and saved sessions |
| Edits to `paths.approvals`, `test-results/`, `playwright-report/`, `blob-report/`, compiled workflows or `protectedPaths` | Tool-written records, generated output, protected files |
| A URL on `project.productionHosts`, or an environment variable or `--project` naming production | Agents never test production |
| In test code: `.only`, `.skip`, `.fixme`, `.fail`, `@quarantine`, `waitForTimeout`, `networkidle`, `force: true`, `retries` above 0 | Each one hides a failure instead of fixing it |
| On `npx playwright test`: `-u` / `--update-snapshots`, `--timeout`, `--ignore-snapshots`, `--retries` other than 0 | The same, at run time |
| `git commit` and `git push` | The user decides what lands |
| Changing or removing an approved scenario block | An approval covers the exact text the user accepted |
| `gh issue create` or `comment` other than to `--repo {issueRepository}` with `--body` | Issues go to one place, with visible text |

After a write, the hook formats the file with `commands.format` (or Prettier when installed): don't run the formatter yourself. When a subagent stops, a hook sends back a hand-off that is missing a section.

### Specification integrity

Feature specifications are the source of truth for expected product behaviour.

- Treat expected behaviour as a requirement, not an assumption.
- Report expected and observed behaviour separately. An application that disagrees with the spec is a finding, not permission to rewrite the spec.
- Never change expected behaviour, or copy observed behaviour into an assertion, to make a test pass.

An approval is a record in `paths.approvals`: a hash of a scenario's title, `Covers:`, oracle, steps and expected results. Editing any of them ends it, so the user always approved the text that is tested. Only commands record approvals and holds. A specialist never runs `{agentic} approve`, `revoke`, `accept`, `migrate`, `hold` or `release`, and never edits a block to match the application.

A block with `- Status: held` describes behaviour the application doesn't deliver yet. Leave its test and its approval as they are.

### File ownership

- Read-only agents never modify files.
- A writer changes only the files its task needs, and never files another specialist owns unless the command says so.
- Never change application source to get past a test failure, unless the task is application development.
- Never overwrite unrelated user changes, reformat unrelated files, or delete tests to make a suite pass.
- Assume you share the working tree with other agents. If a file changes under you unexpectedly, stop and report it rather than overwrite it.

### Evidence

Say exactly what happened, in these terms, and mark each check in the hand-off with the matching marker:

| State | Meaning | Hand-off marker |
| --- | --- | --- |
| Passed | The command ran and succeeded | `[PASS]` |
| Failed | The command ran and reported a failure | `[FAIL]` |
| Blocked | A prerequisite or the environment stopped it from running | `[BLOCKED]` |
| Unverified | It did not run, or there is no evidence that it did | `[NOT RUN]` |

"Implemented" (files changed) is not a verification state: list changes under Changed files. Never treat a blocked or unverified check as a pass, and never describe one passing run as repeated verification.

Give the command and its result for every check, and the error and evidence for every failure. A red run and a repeat run count only when `{agentic} prove` recorded them: quote its `RED` or `GREEN` line. `NOT PROVEN` is a failure to report, not a message to work around.

### Failure classes

Classify a failure before proposing a repair. Use exactly one class; the first row that fits wins. When the evidence doesn't support a class, use `unknown` and say what is missing.

| Class | The evidence shows | Action | Repair |
| --- | --- | --- | --- |
| `environment` | The app, API, seed, sign-in, browser or rate limit was unavailable or unhealthy | Report the failed prerequisite. Stop dependent work. Never call it a product defect | None |
| `application` | The app contradicts the scenario | Report expected and observed separately, with evidence. Never weaken or rewrite the test | None: an issue draft |
| `specification` | The scenario is missing, contradicts itself, or looks out of date. A claim in a chat or ticket that the product changed belongs here too | Report it. The user decides what the product should do | None |
| `intermittent` | The same code both passed and failed, and the cause is in the test | Collect repeat-run evidence. Don't rewrite the test straight away | The writer that owns the file, from the investigator's diagnosis |
| `test` | The app matches the scenario, and the test is wrong | Give reproducible evidence. Keep the intended assertion | The writer that owns the file, from the investigator's diagnosis |
| `unknown` | Anything else | Say what evidence is missing | None |

A proposed repair keeps the same assertion and expected value, and adds no sleep, retry, longer timeout, skip or quarantine.

### Delegation

Specialists don't start other specialists unless the command explicitly allows it. Name the next agent or decision under Recommended next action; the command decides whether it runs. Never imply another agent finished work unless you have its actual result.

### Prohibited actions

Besides what the hooks refuse, and unless the user or the invoking command explicitly authorises it, never:

- Change application behaviour, or a feature specification, to match a test or the application.
- Weaken an assertion, or hide or delete a failing test, by any means.
- Install dependencies or browsers outside the approved environment.
- Change infrastructure, environment configuration, seeded data, or unrelated application code.
- Claim a check passed that didn't run.
- Continue after an explicit stop condition, or bypass an approval gate.
- Start a writer against files another writer is changing.

A command may add restrictions. Follow those too.

### Definition of completion

Your task is complete when the assigned work is finished or a clear blocker is identified, the required verification ran where possible, and the hand-off reports the changes, the findings, what remains and what is uncertain. Then return control. The command, not a specialist, decides whether the overall workflow is complete.

**Core principle:** agents do bounded specialist work, commands coordinate it, and the user keeps authority over every decision that needs approval.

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

### Status

The status describes **your assigned task**, not whether the test under it passes. An investigator that proves an application defect has completed its task, although the test is red.

| Status | Use when |
| --- | --- |
| `COMPLETED` | The assigned task is done, and its required verification ran |
| `PARTIAL` | Some of the work is done, or some required verification is missing. Say which |
| `BLOCKED` | A prerequisite stopped the work: environment, missing config, a stop condition, an approval not given |
| `FAILED` | You did the work, and its goal could not be met: for example the test never went red on a broken assertion, or the repair did not hold |

`BLOCKED` and `FAILED` are valid outcomes. Don't manufacture success to satisfy the contract.

### Rules for the content

- Mark each check with the evidence marker from the policy's Evidence table. A test that was generated, reviewed or listed has not passed; a `[PASS]` needs a command that ran and passed. Include repeat-run counts when relevant.
- Keep expected behaviour (the spec) and observed behaviour (the application) apart.
- Use the policy's failure classes, and `unknown` with what is missing when the evidence doesn't support one.
- List every changed file, including supporting fixtures and configuration.
- Never include secrets, credentials, tokens, personal data, or full environment variable values.

### A filled example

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

### Agent-specific interpretation

| Agent | Findings should focus on | Verification evidence |
| --- | --- | --- |
| `playwright-test-planner` | Requirement traceability, scenario coverage, assumptions, approval-needed decisions | Spec validation, if run; otherwise `[NOT RUN]` |
| `playwright-test-generator` | Generated scenarios, assertions, fixtures, traceability | Exact test command and result; clearly say if not executed |
| `playwright-api-tester` | API status/schema/filters/paging/order/get-by-id behaviour | API acceptance command, report, repeat count if run |
| `playwright-test-reviewer` | Defects, missing coverage, weak assertions, maintainability risks | Files/lines and rationale; review is not test execution |
| `playwright-test-investigator` | Class, cause, failure rate, the repair to make and who makes it; for an audit, gaps and killed or survived mutants | `measure` result, traces, audit command |
| `playwright-exploratory-tester` | Observed workflows, unexpected behaviour, evidence | Environment/seed details and reproducible steps |
