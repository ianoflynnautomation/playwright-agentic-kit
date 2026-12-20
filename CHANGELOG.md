# Changelog

## Unreleased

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
