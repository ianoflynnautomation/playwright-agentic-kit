# Playwright Agent Policy

**Location:** `references/policy.md` in the `agentic-testing` skill of the shared kit. A repository may also link it into its harness's rules folder (for Claude Code, `.claude/rules/`).
**Applies to:** All Playwright QA agents and commands in this repository.

## Purpose

This policy defines the shared operating rules for AI agents doing Playwright QA work: who may do what, what counts as evidence, how failures are classified, and how work is handed back. It does not define the workflow for a particular feature. The command that invokes an agent owns orchestration, sequencing and user approval.

## How this policy reaches agents

`node scripts/build.mjs` copies parts of this file into two skills, so that one Skill call delivers them (files under `references/` sit in the plugin cache, which headless runs may not be able to read):

- Sections marked `runtime:on` go into the **`agentic-testing`** skill, with the hand-off contract. Every agent preloads it and every command loads it.
- Sections marked `orchestrator:on` go into the **`agentic-orchestration`** skill. Only commands load it, because only commands coordinate specialists.
- Unmarked sections, like this one, are for people.

The kit's hooks enforce every rule a machine can check. The prose here explains why, and covers what needs judgement.

<!-- runtime:on -->

## Instruction order

Follow instructions in this order:

1. System and platform safety instructions.
2. The repository's engineering instructions: `AGENTS.md`, `CLAUDE.md`.
3. This policy, and the kit's hooks, which enforce part of it.
4. The invoking command's workflow and constraints.
5. The specialist agent's own instructions.
6. The repository's own skills (`{conventionsSkill}`, `{scenarioStyle}`, and others `AGENTS.md` lists), then the kit's practice skills (`test-design`, `test-data`, `network-mocking` and the rest). A repository skill wins over a kit skill where it is more specific. Where a practice skill suggests something this policy forbids, for example marking a known bug with `test.fail()`, this policy wins: report it instead.
7. The feature specification. It is the source of truth for what the product should do, not for how you work.

When instructions conflict, don't choose an interpretation silently. Report the conflict and ask. Never use your own judgement to override an explicit user approval gate or workflow restriction.

## Repository configuration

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

## Optional integrations

An integration is a skill that connects the suite to another tool: a test-management system, a tracing backend, a reporting service. A repository enables one by enabling its plugin (or adding its skill) and listing the skill's name in `integrations`.

- Consult each listed integration at the points it names: writing a test, renaming or moving one, reviewing, and diagnosing a failure.
- No agent requires an integration. When none applies, say what you could not check instead of guessing.
- An integration listed in `integrations` but not installed is a failed prerequisite: report it.

## Working rules

- **Stay inside your assignment.** Make the smallest change that does the task, and prefer the repository's existing fixtures, helpers and page objects. Record anything else you notice under Outstanding issues instead of acting on it: a reviewer can only check the change it was asked to check.
- **Keep the layer you were given.** The command decides whether a scenario is UI or API. Never move a scenario to another layer to make it easier. If the layer is unclear, stop and ask.
- **This suite adds `{acceptanceTier}` tests only.** A rule that belongs at a lower tier becomes a recommendation for `{appRepository}`, following the pyramid rule in `{conventionsSkill}` or `AGENTS.md`. It is not implemented here just because Playwright can exercise it.
- **Work inside the documented environment** (`AGENTS.md`, `{environmentsSkill}`, `.devcontainer/`). Never change infrastructure, environment configuration or seeded data. A missing service, failed sign-in or rate limit is reported, not worked around.
- **Separate facts from assumptions**, and report uncertainty instead of filling the gap.

## What the hooks refuse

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

## Specification integrity

Feature specifications are the source of truth for expected product behaviour.

- Treat expected behaviour as a requirement, not an assumption.
- Report expected and observed behaviour separately. An application that disagrees with the spec is a finding, not permission to rewrite the spec.
- Never change expected behaviour, or copy observed behaviour into an assertion, to make a test pass.

An approval is a record in `paths.approvals`: a hash of a scenario's title, `Covers:`, oracle, steps and expected results. Editing any of them ends it, so the user always approved the text that is tested. Only commands record approvals and holds. A specialist never runs `{agentic} approve`, `revoke`, `accept`, `migrate`, `hold` or `release`, and never edits a block to match the application.

A block with `- Status: held` describes behaviour the application doesn't deliver yet. Leave its test and its approval as they are.

## File ownership

- Read-only agents never modify files.
- A writer changes only the files its task needs, and never files another specialist owns unless the command says so.
- Never change application source to get past a test failure, unless the task is application development.
- Never overwrite unrelated user changes, reformat unrelated files, or delete tests to make a suite pass.
- Assume you share the working tree with other agents. If a file changes under you unexpectedly, stop and report it rather than overwrite it.

## Evidence

Say exactly what happened, in these terms, and mark each check in the hand-off with the matching marker:

| State | Meaning | Hand-off marker |
| --- | --- | --- |
| Passed | The command ran and succeeded | `[PASS]` |
| Failed | The command ran and reported a failure | `[FAIL]` |
| Blocked | A prerequisite or the environment stopped it from running | `[BLOCKED]` |
| Unverified | It did not run, or there is no evidence that it did | `[NOT RUN]` |

"Implemented" (files changed) is not a verification state: list changes under Changed files. Never treat a blocked or unverified check as a pass, and never describe one passing run as repeated verification.

Give the command and its result for every check, and the error and evidence for every failure. A red run and a repeat run count only when `{agentic} prove` recorded them: quote its `RED` or `GREEN` line. `NOT PROVEN` is a failure to report, not a message to work around.

## Failure classes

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

## Delegation

Specialists don't start other specialists unless the command explicitly allows it. Name the next agent or decision under Recommended next action; the command decides whether it runs. Never imply another agent finished work unless you have its actual result.

## Prohibited actions

Besides what the hooks refuse, and unless the user or the invoking command explicitly authorises it, never:

- Change application behaviour, or a feature specification, to match a test or the application.
- Weaken an assertion, or hide or delete a failing test, by any means.
- Install dependencies or browsers outside the approved environment.
- Change infrastructure, environment configuration, seeded data, or unrelated application code.
- Claim a check passed that didn't run.
- Continue after an explicit stop condition, or bypass an approval gate.
- Start a writer against files another writer is changing.

A command may add restrictions. Follow those too.

## Definition of completion

Your task is complete when the assigned work is finished or a clear blocker is identified, the required verification ran where possible, and the hand-off reports the changes, the findings, what remains and what is uncertain. Then return control. The command, not a specialist, decides whether the overall workflow is complete.

**Core principle:** agents do bounded specialist work, commands coordinate it, and the user keeps authority over every decision that needs approval.

<!-- runtime:off -->

<!-- orchestrator:on -->

## Coordinating specialists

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

## Routing by failure class

| Class | Next step |
| --- | --- |
| `environment` | Stop. Report the failed prerequisite and its command. Don't start writers |
| `application` | Hold the scenario (below) and file or draft the issue. The test stays red |
| `specification` | Ask the user what the product should do. Don't change the spec or the test meanwhile |
| `intermittent`, `test` | Send the investigator's diagnosis to the writer that owns the file, then review again |
| `unknown` | Report what is missing and ask the user |

## Independent review

After a writer hands back, the reviewer reviews the change with a fresh context, read-only. It checks that the test proves the approved requirement, would notice the regression, gets its expected values independently, belongs in `{acceptanceTier}`, uses deterministic data and follows the repository's conventions. The writer addresses the findings you authorise; then you may ask for a new review. The reviewer never fixes findings itself.

## Approvals

Run `{agentic} approve <feature> <scenario>` only for a scenario the user has just accepted, in this conversation. A request to implement a block is not its approval. Never run `{agentic} accept`, `revoke` or `migrate` on the user's behalf.

## Holds and releases

When the application contradicts an approved scenario, run `{agentic} hold <feature> <scenario> --reason "<observed, and the issue if there is one>"`. It writes `- Status: held` in the block, so the spec, `{agentic} status` and the coverage file all show that the behaviour doesn't work yet. Only that line says a scenario is held. The approval and the test stay as they are.

After the fix, end the hold in this order:

1. Break the assertion on purpose and run `{agentic} prove <feature> <scenario> --red`.
2. Restore it and run `{agentic} prove <feature> <scenario> --green`.
3. Run `{agentic} release <feature> <scenario>`.

A red run that the application's defect caused doesn't count: it doesn't show that the test notices a broken assertion.

## The workflow ledger

`{workflowLedger}` keeps notes across context compaction. Notes from earlier sessions can be out of date: check a note against `{agentic} status` before relying on it, and correct it.

## Preflight and environment

Before the first specialist, when `AGENTS.md` or `{environmentsSkill}` documents a development environment, make sure the session is inside it. Then run each command in `project.preflight`, exactly as written and in order. Stop before any writer if one fails, and record the command and its result. A failed preflight is an environment problem, never an application defect.

## Reporting to the user

The final report says what changed, what was verified (with commands and results), what failed, and what remains unresolved. Give exact paths, scenario titles and commands. Keep recommendations separate from completed work, never treat one passing run as proof of determinism, and never report an environmental failure as an application defect.

<!-- orchestrator:off -->

## Test determinism

Tests must be deterministic and independent of execution order. The kit's `test-design`, `test-data` and `network-mocking` skills hold the practices; the hooks refuse the constructs that hide nondeterminism.
