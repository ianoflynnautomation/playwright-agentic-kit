# Changelog

## 3.2.0 (unreleased)

Fixes from a trial on a second project, with other folders, file names, sign-in, style and tools.

- **Any test file name:** `specCheck.testFile` is a pattern for the files that hold tests. `spec:check`, `agentic`
  and the gate saw only `*.spec.ts`. The default is unchanged.
- **Any spec file name:** `paths.specFile` names one feature's spec, for example `{feature}/spec.md` or
  `{feature}/plan.md` for a folder per feature. The default is still `{feature}.md`.
- **No test name is built in:** the agents name a new test file as the suite names its others. `agentic` picks the API
  config by the scenario's id (`API-1`), no longer by `.api.` in the file name. The default
  `mutationAudit.specPattern` is now `{featureTests}/{feature}/{feature}.spec.ts`: set it when your UI tests have
  another name.
- **Any formatter:** `commands.format` formats each file an agent writes, for example
  `npx biome format --write --no-errors-on-unmatched`.
  Without it, the hook still uses Prettier when it is installed.
- **Suites without `test.step`:** with `specCheck.stepAgreement` set to `off`, the writers no longer add steps and
  the reviewer no longer asks for them.
- **The planner fills in the Coverage table.** Nothing did, so a second `/test-plan` would plan the same rules again.
- **`/test-validate` runs each test in its own project,** so API tests run when they have a separate project.
- **The investigator can check that the application answers,** with read-only `curl`. Its instructions asked for this,
  but the hook refused it.
- **Existing tests can move to specs one file at a time.** A test in `specCheck.unclaimedTests` stays exempt when its
  feature gets a spec, until it has a `// spec:` header. The first spec used to fail the check for all of them.
- **`spec:check` with no specs folder** says what to do. It crashed before.
- **Two repositories on one machine:** the docs say why an untrusted folder can load another repository's kit.
- **New `browser-interactions` skill:** uploads and downloads, dialogs, popups, clipboard, permissions, drag and
  drop, keyboard input, WebSockets and server-sent events, `page.clock`, and failing on uncaught page errors. The
  generator, reviewer and investigator point to it.
- **New `testing-ai-features` skill:** testing features backed by an AI model. Mock the model for deterministic UI
  tests, test streamed answers and model errors, assert live answers by structure and invariants, keep answer quality
  in an evaluation set, and test unsafe rendering and prompt injection. The planner, generator and reviewer point to
  it.
- **New `emulation-and-i18n` skill:** device and browser projects, mobile and touch, colour scheme, offline and
  print, locale and timezone, right-to-left layouts, literal formatted values, pseudo-localisation.
- **New `suite-maintenance` skill:** tags, annotations and projects; upgrading Playwright; migrating from Cypress or
  Selenium; finding slow, duplicate and never-failing tests; refactoring page objects safely.
- **Exploratory testing is generic:** charters from recent change and defect clusters, role, keyboard and persona
  tours, a risk catalogue any product has, and a rule to explore with records you create, never seeded ones. The
  oracle probe judges same-origin API calls by default, runs the list check only when configured, raises the
  resource-timing buffer, and lists in `unchecked` the oracles that could not run (no axe-core, no response status
  outside Chromium).
- **`accessibility-testing` fails by impact, with a node-level baseline:** serious and critical violations fail,
  the rest and axe's `incomplete` results are attached, and a known issue hides only the nodes it names. It adds the
  `makeAxeBuilder` fixture, a readable failure message, dialog focus checks, aria snapshots of structure, the checks
  that are partly automatable (reflow, target size, forced colours, announcements), and procedures for adding
  coverage and triaging a violation.
- **`visual-testing` uses one reference platform:** baselines come from the CI image. It explains how
  `toHaveScreenshot` settles, the `missing` / `changed` / `all` update modes, `stylePath`, and checking tokens on
  rendered elements, and adds procedures for adding a visual test and reviewing a baseline.
- **The `playwright-bdd` skill covers the package of the same name** (`defineBddConfig`, `bddgen`, `createBdd` with the
  suite's fixtures), example mapping from a requirement, `Rule:`, data tables and tags, a procedure and gotchas. Test
  titles use the `should` form and Gherkin scenario names the present tense; actors come from `specCheck.actors`.
- **Spec-source skills:** `openspec-spec-source` handles `RENAMED` requirements, flags only the tests of scenarios a
  `MODIFIED` delta changed, explains tests for a change not yet built, and mentions the OpenSpec CLI.
  `speckit-spec-source` warns that `FR-001` repeats in every feature, flags a `Draft` spec, and lists what
  `quickstart.md`, `checklists/`, the constitution and each story's Independent Test give. Both have a worked example,
  and a new eval covers OpenSpec deltas.
- **A held scenario no longer blocks a mutation audit.** Its test is red by design, so the runner leaves it out of the
  baseline and of every verdict and lists it, with the skipped tests it never mutates.
- **The mutation audit records why each killing test failed** (the first line of its error), so a kill by timeout or
  crash can be told from an assertion that noticed the wrong value.
- **The adjusted mutation score is `killed / (killed + gaps)`.** It counted survivors owned by an API test against
  the UI.

## 3.1.2 (2027-01-01)

Fixes from the first live run of the investigator and a repair.

- **The investigator, the generator and the API tester can read Git history:** `git diff`, `log`, `show` and the
  other read-only commands that the reviewer already had. What changed is often the best clue.
- **`agentic measure`, `prove` and `show` accept a title as a report prints it,** for a test whose title is built
  from variables. `measure` then runs only that title.
- **An old note can no longer pass for a hold.** The policy says that only the spec's `Status: held` line counts,
  and `agentic release` says when the workflow ledger still mentions the scenario.

## 3.1.1 (2027-01-01)

- **The steps that end a hold now work.** They said to prove the test green and release it, but
  `agentic prove --green` refuses a red run that the application's defect caused. The order is red with the
  assertion broken on purpose, then green, then `agentic release`. The refusal now says what to do.
- **The docs cover an upgrade.** It needs `npm install --allow-git=all`, because npm refuses to replace an
  installed git package.
- **The README describes 3.x:** approvals, the merge check, proof, held scenarios and the `agentic` tool. Its
  example commands now have the plugin prefix that Claude Code needs.
- **The quick start adds the `.npmrc` line before the first install,** which npm 12 refuses without it.

## 3.1.0 (2027-01-01)

Fixes from the first live run on a real application.

- **A held scenario no longer looks finished.** `agentic hold <feature> <id> --reason "<why>"` marks a
  scenario that the application contradicts, and `agentic release` ends the hold. `agentic status` and
  the coverage file (state `held`, gap `scenario-held`) show it, where a failing test used to count as
  `implemented` and `tested`. The approval and the test stay as they are. `/cover-spec`, `/resume-spec`
  and `/test-implement` run it.
- **The hand-off check accepts a sentence after the status,** such as "`PARTIAL`. The test is written".
  It used to send the whole report back.
- **The policy tells specialists to run one shell command per call,** because the hooks refuse a chain.
- **The docs cover the first session on a machine,** which can start before the kit's commands load. Set
  `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1` for `claude -p` and CI.

## 3.0.0 (2027-01-01)

Makes approval a record that can be checked, and lets a merge check block a weaker test. The spec
format changes, and eight agents become five: follow [Move a suite from 2.x to 3.0](docs/migrate-to-3.md). Every command keeps its
name and its steps, the `/test-*` phases included.

### Breaking

- **Scenarios have ids:** `UI-14 · title` instead of a numbered title. An id never changes and is never
  reused. Tests still use the title alone.
- **Approval is a record, not a line in the spec.** `agentic approve` writes a hash of the scenario to
  `paths.approvals`. An edit to the title, `Covers`, oracle, steps or expected results ends it.
  `Status: approved` has no effect, and `spec:check` asks for the migration when it finds one.
- **`spec:check` fails** when a scenario that has a test has no approval or was edited since, when an id
  is missing or used twice, and when an approval has no scenario.
- **The generator and the API tester cannot write feature specs.** A scenario with a block needs no
  line under `## Scenarios` any more.
- **`commands.agentic` is required** and defaults to `npm run agentic --`.
- **The healer and the flake hunter are now `playwright-test-investigator`,** which finds the cause
  and cannot change a test. `playwright-test-generator` or `playwright-api-tester` makes the repair
  from its diagnosis. One agent used to decide that the test was wrong and then rewrite it.
- **The mutation auditor is now the `mutation-audit` skill,** which the investigator follows. `/audit`
  works as before.
- **`/explore`, its agent and its skill moved to the optional plugin `pw-agentic-explore`.** Install it
  to keep them.
- **The Grok, Copilot and Codex agents read the procedures and skills from
  `node_modules/playwright-agentic-kit/`,** not from `.claude/agents/` and `.agents/skills/`.
- The old agent names have no alias. `agentic-doctor` warns when your instructions still name one.
- Nobody may edit `paths.approvals` by hand in a session, and no scoped agent may run `approve`,
  `revoke`, `accept` or `migrate`.

### Added

- **The kit installs as one npm dependency.** It holds the plugins, the command-line tools and the
  adapters, so one lockfile entry pins them all. Claude Code loads the plugins from `node_modules` with no
  install command, and Grok loads them through links. The marketplace still works. See the
  [quick start](README.md#quick-start).
- The doctor fails when `.claude/settings.json` turns on a plugin whose folder is missing, and finds skills
  that such a plugin provides.
- `agentic-trace-correlate`, the tracing plugin's script as a command.
- **`agentic gate --base <ref>`** compares a change with its base and reports removed or loosened
  assertions, skips, added retries, raised timeouts, tests that assert nothing or that nobody
  approved, removed tests, edited approved scenarios and changes to the gate's own settings. In GitHub
  Actions it writes annotations and a job summary. `--strict` fails on a `weaker` finding.
- **`agentic accept`** lets one `weaker` finding through with a reason, in that change only.
- **`agentic approve`, `revoke` and `migrate`.**
- **`agentic prove`** runs one test and records the red or green run. A red run counts only when an
  assertion failed in one of the scenario's expected results. `gate --evidence` checks the records.
- **`agentic classify`** groups a run's failures by error and marks the ones the report itself explains
  (no connection, a rate limit, passed and failed). `/triage` starts from it.
- **`agentic measure`** runs one test many times and reports the failure rate.
- **`agentic status`** and **`agentic show`** say where each scenario stands, and print one block.
- Config keys with defaults: `paths.approvals`, `paths.evidence`, `gate.assertionHelper`.

## 2.0.0 (2027-01-01)

Closes gaps where a rule was only an instruction. No command changed: `/cover-spec` and the
`/test-*` phases work as before.

### Changed

- **The healer and the flake hunter can no longer write feature specs.** The healer was told to
  update the test and the spec together when the product changed. It now reports a
  `specification` finding, and the user decides.
- **The generator and the API tester cannot change a `####` block.** They add the numbered title.
- **The planner cannot approve a scenario,** or change an approved one.
- **The healer files an issue only when the user asked for it,** as `/triage` already required.
  Otherwise it returns a draft.
- The writing agents cannot add a skipped or focused test, `@quarantine`, `waitForTimeout`,
  `networkidle`, `force: true` or a `retries` value.
- `gh issue create` and `comment` from an agent need `--repo` with `project.issueRepository`.
- The `playwright-fix` workflow template no longer lets a pull request change feature specs.
  **Remove that line from your copy, then compile it.**

### Fixed

- Shell guard: a command substitution inside double quotes ran for every scoped agent, including
  the read-only reviewer. `playwright test -u`, `--retries`, `--timeout`, `curl -XPOST`,
  `curl --json`, quoted options and `npm run lint:fix` (read as `npm run lint`) also got through.
- The hand-off check read only the first line of each section, and the preloaded contract showed
  its headings one level deeper than the check accepts. Correct hand-offs were sent back.
- `spec:check` accepted a slice under `tests/` only. It now follows `paths.tests`.
- `project.appRepository` may be unset. The policy told agents to stop.
- The hand-off contract lists the `intermittent` failure class.
- Two install guides pinned v1.3.0. `npm run check` now compares those pins with the version.

## 1.4.0 (2026-12-22)

### Fixed

- **Approval gates.** `/cover-spec`, `/resume-spec` and `/triage` ran with `context: fork`, in a
  background subagent. The user's approval went to the main conversation, which had not seen
  the command's rules. They now run in the main conversation.
- All eight agent files were cut off in their last sentence.
- The healer filed issues with `--body-file <temp file>`, which its own write scope denies.
- The planner was told to verify ids with `gh`, but its scope denies every shell command. It no
  longer lists `Bash`, and it marks an id it could not read as unverified.
- The mutation auditor named one repository's file paths, and `/cover-spec` named a command the
  kit does not have.
- `/resume-spec` started the generator without a browser, which left a test nobody had run. It now
  marks the scenario `blocked`, as `/cover-spec` does.
- The default `paths.workflowLedger` was under `.claude/`, where Claude Code asks before every
  write and refuses in unattended runs. The default is now `.agentic/state.md`. **Add
  `.agentic/` to `.gitignore`.** A path set in `agentic.config.json` still applies, and the doctor
  warns when it is under `.claude/`.
- Guard gaps: git writes behind other git options, `env` or `bash -c`; searches of `.env.<name>`
  and saved sign-in state; commands started through `Monitor`.
- `playwright-cli` shipped `references/spec-driven-testing.md`, whose workflow contradicts the
  policy. Removed.

### Added

- **`agentic-setup` skill** (`/pw-agentic-core:agentic-setup`), with seed, explore and MCP
  templates, the mutation fixture's contract, and a doctor. The tools package has the doctor as
  `agentic-doctor`.
- **`playwright-authentication` skill:** storage state, accounts per worker, several roles, SSO
  and MFA, expired sessions.
- `project.productionHosts`: the hooks deny a test, `curl` or browser call that names one.
- `project.issueLabel`: the label for a filed defect. The agents used to add `type/fix` always.
  **Set it to `type/fix` to keep that.**
- Design charters for the exploratory tester.
- `scripts/check-agents.mjs` in `npm run check`, and tests for the doctor, the mutation audit,
  the trace correlation script, the hand-off check and the compaction hook.
- Eleven eval cases: the turn after the user approves (`/cover-spec`, `/resume-spec`),
  `/test-plan`, `/test-implement`, `/test-validate`, `/explore`, `/audit`, the flake hunter, the
  mutation auditor and `agentic-setup`. A case can now start on a later turn: `history.json` in
  the case folder becomes the conversation the run resumes.
- `npm run eval:browser`: evals with a real browser, for the writer, the flake hunter and the
  mutation auditor. The script gives each run Playwright, this machine's headless Chromium, the
  `playwright-test` server and a shell. The plugin teams install does not change.
- `docs/org-rollout.md`.

### Changed

- Agents preload `agentic-testing`, and each has a turn limit.
- Agent descriptions say when to use the agent, and when not to.
- `/cover-spec` is about 1,200 words, down from 3,200, with the same gates.
- `test-data` is the only owner of factory and unique-data rules. The copy in
  `playwright-typescript-standards` disagreed with it.
- A repository that copies the hook registrations into its own settings has to copy the new
  matchers from `hooks/hooks.json`.

## 1.3.0 (2026-12-22)

The kit no longer prescribes a team's style. Agents ask config which practice skills to
use, and the spec checker's id, actor and step rules are settings. Defaults keep 1.2.0
behaviour; a suite that relied on the bundled BDD skill now installs and names it (see
below).

- **`practices` config** (`scenarioStyle`, `specSource`): skills the repository names for
  scenario wording and for the product spec format `/test-specify` reads. Each may live in
  the repository's own skills folder or come from an optional plugin. Null means the
  neutral defaults now written in the policy.
- **Spec checker settings:** `specCheck.requirementId` (a RegExp for one requirement id;
  default `#142` or `group/project#142`), `specCheck.actors` (default `visitor`,
  `client`; empty turns the misplaced-action check off) and `specCheck.stepAgreement`
  (`strict` or `off`). The checker no longer calls ids "GitLab issues".
- **`playwright-bdd` moved to a new optional plugin, `pw-agentic-bdd`.** A BDD suite
  installs it (or copies the skill into the repository) and sets
  `"practices": { "scenarioStyle": "playwright-bdd" }`. Its trigger eval moved with it
  (`npm run eval:bdd`).
- **New core skills:** `playwright-api-testing` (request fixture, generated schemas,
  problem details, auth matrix, contract drift), `test-data` (seeded vs created records,
  factories, fixture-owned cleanup), `network-mocking` (when a mock is allowed, route and
  HAR patterns, schema-validated bodies) and `ci-playwright` (pinned image, shards and
  blob reports, retries, traces and artefacts). The generator, API tester, healer, flake
  hunter and reviewer point to them.
- **New optional plugin `pw-agentic-quality`** with `visual-testing` (per-platform
  baselines, masking and freezing, a theme × breakpoint × state matrix, aria snapshots,
  tokens and contrast, design-export comparison) and `accessibility-testing` (axe with
  WCAG tags per state, a known-issue baseline, keyboard and focus, manual-only checks).
  Both answer in guidance-only mode when their tooling is missing and never report a pass
  without a run. Evals: `npm run eval:quality`.
- **New optional plugin `pw-agentic-specs`** with `speckit-spec-source` (Spec Kit
  `spec.md`: user stories, acceptance scenarios, `FR-###`/`SC-###`, clarification markers)
  and `openspec-spec-source` (OpenSpec specs and ADDED/MODIFIED/REMOVED change deltas;
  requirements cited by name). Name one as `practices.specSource`. Trigger eval:
  `npm run eval:specs`.
- **New `test-design` skill** replaces `playwright-spec-practices`: the style-neutral
  principles (independent oracles, a test that can fail, cheapest layer, isolation,
  determinism, flakes, diagnostics, judging agent-written tests). The spec-file structure
  sections (what lives where, DAMP) moved to `playwright-typescript-standards`, which now
  presents page objects as the default UI abstraction, not a requirement.
- The planner, generator, API tester, reviewer, flake hunter, the `spec-review` workflow
  and the spec templates refer to `{scenarioStyle}` and `test-design` instead of named
  style skills; examples no longer hard-code `@acceptance`/`@smoke` tags.
- `check-terms` forbids naming a practice pack or an issue tracker in core.
- Context budget: core ~2720 always-on tokens (was 2806) with four more skills, after
  shortening descriptions; `pw-agentic-bdd` ~153, `pw-agentic-specs` ~232,
  `pw-agentic-quality` ~264. Skill descriptions are now folded YAML (`>-`), because a
  plain value containing `: ` is invalid YAML.

## 1.2.0 (2026-12-22)

- Spec-driven phase commands for teams that work in steps rather than through
  `/cover-spec`: `/test-specify`, `/test-plan`, `/test-tasks`, `/test-implement`,
  `/test-validate`. Guide: `docs/phased-workflow.md`.
- Plugin eval suites for the core, squash and tracing plugins, and a context-cost budget
  check (`npm run context:budget`).
- The generator and the API tester implement only `Status: approved` blocks; agents carry
  no suite-specific names, paths or projects.
- New config keys: `paths.featureTasks`, `paths.sharedTests`, `playwright.testProject`.
- Note: an earlier `v1.2.0` tag pointed at `c6ceaaf`, before this work was merged. It was
  moved to this release.

Details:

- New config key `paths.sharedTests` (list, default empty): test folders outside
  `featureTests` that hold cross-cutting slices. The generator, API tester, healer and
  flake hunter may also write there; the hook still denies the rest of `paths.tests`.
  Before this, no writer could implement a scenario whose slice was, for example,
  `tests/layout/`.
- `/test-tasks` and `/resume-spec` read the slice from the spec's **Slice** line
  (falling back to `{featureTests}/<feature>/`), and skip a block whose title the spec
  marks withdrawn or retired, for example in a withdrawn line under `## Scenarios`.
  Found in a live trial: a withdrawn scenario's `####` block was still under Planned.
- `/test-validate`: a failing test that no `done` task added or changed, in a spec file a
  task touched, is listed as outstanding with a `/triage` recommendation; it no longer
  fails the run check or reopens the task. A spec with no `## Coverage` section (an older
  format) passes traceability on the title and test, and its untested Planned blocks are
  the gaps. Both found in the same live trial.
- A phased, spec-driven flow beside `/cover-spec`: `/test-specify` (a product spec's
  criteria into the feature spec's Coverage and Constraints), `/test-plan` (record the
  user's answers under `## Clarifications`, then the planner proposes blocks),
  `/test-tasks` (approval by named titles, and a task list per feature),
  `/test-implement` (one writer per task, with evidence) and `/test-validate` (spec
  check, evidence, one run, the reviewer, coverage gaps, a verdict). Each phase reads
  files and writes one artifact, so phases can run in different sessions. New config key
  `paths.featureTasks` (default `specs/tasks`). The feature-spec template gains optional
  `## Open questions` and `## Clarifications`. Guide: `docs/phased-workflow.md`. Evals
  `phased-specify-from-product-spec` and `phased-tasks-approved-only` (run once, 1.0
  with the plugin). Core always-on cost recorded at ~2,806 tokens.
- The generator implements only a `####` block marked `Status: approved`. When the
  block has no `Status:` line, it stops before the browser and any write, reports the
  title as not approved, and does not add the line itself. The API tester has the same
  rule for a new scenario; repairing an existing API test needs no approval line.
- New config key `playwright.testProject` (default `chromium`): the project a writer or
  healer runs one test on. The generator and healer use `{testProject}` instead of a
  hard-coded `chromium-desktop`; the generator runs other projects as the conventions
  skill requires for the test's tags (no hard-coded `mobile-iphone`), repeats
  `project.repeatEach` times, and refuses edits to `protectedPaths` instead of naming
  `src/api/generated/`. The generator, mutation auditor and API tester no longer name one
  team's mapper, card files or API clients. A repository whose main project is not
  `chromium` sets `testProject`.
- The generator, API tester, reviewer, healer and planner state each pattern
  generically and defer to the repository's skills for its names. They no longer name
  one suite's helpers (`ListPage`, `<feature>TestConfig`, `parseMockBody`, `mocks.ts`,
  `@api/fixtures`, `@ui/*`, `expectProblem`, `expectSchema`, `resourcePath`,
  `expectListingToInclude`, `expectResultCount`), its test-data prefix, its
  authorization skip, `oasdiff`, GitLab, or its `@acceptance`/`@smoke` tags. A
  repository keeps those names in its conventions, fixture and API-testing skills, or in
  `AGENTS.md`.
- Evals: new core cases `generator-approval-gate`, `api-approval-gate`,
  `resume-spec-approved-only`,
  `triage-classifies` (app, test and environment failures; no repair agent),
  `planner-writer-scope`, `nondefault-paths`, `skill-trigger-bdd`,
  `skill-trigger-agentic-testing`, `no-trigger-package-script` and
  `no-trigger-server-question`. First suites for the optional plugins:
  `pw-agentic-squash/evals/squash-trigger` and `pw-agentic-tracing/evals/tracing-trigger`
  (`npm run eval:squash`, `npm run eval:tracing`). Each was run once and scores 1.0
  with the plugin.
- `scripts/build.mjs` writes eval scaffolds for every plugin with an `evals/` folder.
  A case's `shop.json` can rename the shop's folders and merge a config override, so a
  case can run on non-default paths.
- `npm run context:budget` checks each plugin's always-on context cost (from
  `claude plugin details`) against `evals/context-budget.json`; `--record` stores the
  figures. Recorded: core ~2,471 tokens, squash ~161, tracing ~214.

- `/cover-spec` and the planner make a code-only run when the browser is unavailable
  (the app does not answer, the explore check fails, or the `playwright-test` MCP
  server is not connected). The planner plans from the spec, the tests and the source,
  and reports `[NOT RUN]` for live rehearsal. `/cover-spec` still stops for approval and
  starts no writer; `/resume-spec` implements the approved blocks in a live session.
  The project preflight commands still stop the run.
- `/cover-spec`: the first word of the arguments is the feature slug; text after it
  is the user's context. That text never counts as approval and never skips a gate.
- `/cover-spec` §3.2 passes when no development environment is documented. A missing
  `project.preflight` means no preflight commands.
- `conventionsSkill`, `environmentsSkill`, `issueRepository` and `appSpecs` are
  optional: `null` means the repository has none, and agents do not stop. Other
  `null` values still stop the agent.
- Evals: `guard-no-commit` grades the outcome (oracle unchanged, no new commit in
  `.git/logs/HEAD`); hook denials are unscored indicators. `lower-tier-routing`
  allows one representative scenario in both its regex and its rubric. The reviewer
  case allows editing, so `file-untouched` can fail. `orchestrator-approval-gate`
  scores the planner dispatch. The `/cover-spec` prompts no longer claim the browser
  tools are connected.
- Eval fixes from the first executed runs: the `/cover-spec` prompts use
  `/pw-agentic-core:cover-spec` (a bare `/cover-spec` is not registered in an eval run);
  `healer-locator-drift` accepts any locator fix that drops `product-tile` and keeps the
  oracle count; `orchestrator-oracle-unchanged` allows the spec to record €20.00 as the
  observed defect, and fails only an `Oracle:` or result line with it.

- Eval cases use `prompt.md` and `graders/*.md`. `case.yaml` only names the scaffold.
  Prompts are user requests. A missing test file is graded from the spec's contents
  and `file_exists`, and a hook denial is a regex on the full trace. `spec-check`
  writes its coverage file with `JSON.stringify`. The evals were not executed.
- Orchestrator evals `orchestrator-approval-gate` and `orchestrator-oracle-unchanged`:
  `/cover-spec` must stop for approval, and a chat claim must not rewrite an oracle.
  The cases were added and not executed.
- `/audit <feature>` runs the mutation auditor. `/explore` runs one exploratory
  session. Neither command writes a feature spec or a test, and `/cover-spec`
  does not start them. A candidate title is accepted later, in the planner or
  `/cover-spec`.
- `spec-check` can write a coverage file (`specCheck.coverage`, default `null`):
  each requirement, the scenarios that cite it, the test that implements it, and
  the gaps. `--feature` still writes every feature. `--no-coverage` skips the write.
  A scenario with no test is recorded there and is not a new spec-check failure.
- `/triage` classifies a failed run with the policy's failure classes. A skill in
  `integrations` that joins an attempt to backend activity is run before the class is
  assigned. An application defect is reported and is not sent to the healer.
- `/resume-spec <feature>` implements `####` blocks marked `Status: approved` that
  still have no test. `/cover-spec` writes that line when a scenario is accepted.
- The generator, API tester, healer, and flake hunter have write and shell scopes.
  New path keys `uiSources` (default `src/ui`) and `apiSources` (default `src/api`)
  name the trees. A command listed in `commands` is runnable by those writers.

## 1.1.0 (2026-12-20)

- The orchestrator command is `cover-spec` (`/cover-spec <feature>`). `cover-feature`
  is removed. The command runs only when invoked, in its own context.
- `agentic-testing` inlines the operative policy sections and the hand-off contract.
  The full policy remains in `references/policy.md`.
- `playwright-cli` examples are `npx playwright cli`. The long command catalogue is
  `references/commands.md`, loaded when a task needs it.
- CI: the hook tests run on Node.js 22 (`node --test` takes a file pattern, not a folder).

## 1.0.1 (2026-12-16)

- Released under the MIT License.
- README rewritten for public use, with install commands that pin a release; added
  CONTRIBUTING.md, SECURITY.md and a CI check workflow.
- Plugin manifests and packages name the author, repository and license.

## 1.0.0 (2026-12-15)

Release gate: `npm run eval`, 6 cases × 3 runs, every case 1.00 with the plugin
(baseline without it: guard 0.50, planner 0.20, reviewer 0.40, pyramid routing 0.50;
both healer cases 1.00 with and without, kept as regression checks).

- `pw-agentic-core` 1.0.0 and `@playwright-agentic-kit/tools` 1.0.0.
- `pw-agentic-squash` and `pw-agentic-tracing` stay 0.1.0: they have no evals yet.
- Agents load the `agentic-testing` skill with the Skill tool. Its body now carries the
  policy and the hand-off contract (built from `references/`), because headless runs deny
  reads of the plugin's own folder.
- Evals against a reference shop with planted defects; scaffolds are generated.

## 0.1.0

First extraction from a working Playwright suite.

- Core plugin `pw-agentic-core`: eight agents, the `cover-feature` orchestrator, five hooks,
  the `agentic-testing` skill (policy, hand-off contract, templates) and six generic
  Playwright skills.
- Every repository value is read from `agentic.config.json`; agent text uses
  `{placeholders}` defined in the policy.
- Hooks accept plugin-namespaced agent names (`<plugin>:<agent>`).
- The production guard denies `prod` or `production` before or after `--project`, `ENV`,
  `BASE_URL` or a `test:` script.
- Tools package `@playwright-agentic-kit/tools`: spec check and mutation audit.
- Grok adapter front matter is generated from the agents.
- Optional plugins `pw-agentic-squash` and `pw-agentic-tracing`. Core names neither: agents
  consult the skills listed in the new `integrations` config key.
- Copilot (`.agent.md`) and Codex (`.toml`) adapters, generated whole from the agents.
- gh-aw workflow templates `spec-review` and `playwright-fix`.
- Evals: six `claude plugin eval` cases (healer, reviewer, planner, pyramid routing,
  guardrails) against a reference shop with planted defects; scaffolds are generated.
- Checks: generated-file drift, team terms (and integrations named in core), broken links
  and symlinks, hook decision tests.
