# pw-agentic-core

Spec-driven Playwright acceptance testing for Claude Code: five specialist agents,
orchestrator commands, guardrail hooks and shared skills. Each repository describes
itself in one `agentic.config.json`, so the same plugin works in any Playwright suite.

## Install

Follow the kit's [quick start](../../README.md#quick-start), then run `/pw-agentic-core:agentic-setup`.

## What it contains

| Part                                 | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`agents/`](agents/)                 | `playwright-test-planner`, `-test-generator`, `-api-tester`, `-test-investigator`, `-test-reviewer`                                                                                                                                                                                                                                                                                                                                                                   |
| [`commands/`](commands/)             | `cover-spec`: plan, approve, implement and review one feature. `resume-spec`: implement approved blocks that have no test. `triage`: classify a failed run, and repair a test only after your yes. `audit`: measure whether UI tests catch wrong data. It does not write the feature spec. `test-specify`, `test-plan`, `test-tasks`, `test-implement`, `test-validate`: the same work as `cover-spec` in reviewed phases ([guide](../../docs/phased-workflow.md)).   |
| [`hooks/`](hooks/)                   | Guardrails: no commit or push, no production runs, no secret reads, protected paths, per-agent write scopes, formatting after edits, hand-off checks, workflow ledger across compaction                                                                                                                                                                                                                                                                               |
| [`skills/`](skills/)                 | `agentic-setup` (set up a repository, and the doctor), `agentic-testing` (policy, hand-off contract, templates), `agentic-orchestration` (rules for commands that coordinate specialists), `test-design` (scenario selection, assertions that can fail, oracles, isolation, flakes) and generic Playwright skills: `playwright-typescript-standards`, `playwright-api-testing`, `playwright-authentication`, `test-data`, `network-mocking`, `browser-interactions`, `testing-ai-features`, `emulation-and-i18n`, `suite-maintenance`, `ci-playwright`, `playwright-cli`, `devtools`. `mutation-audit` holds the procedure behind `/audit`. No scenario style: see `practices` below |
| [`lib/`](lib/), [`schema/`](schema/) | The config loader the hooks use, and the JSON Schema for `agentic.config.json`                                                                                                                                                                                                                                                                                                                                                                                        |

## What a repository provides

- `agentic.config.json` at its root, valid against
  [`schema/agentic.config.schema.json`](schema/agentic.config.schema.json). Every key has a
  default; set the ones that differ.
- `AGENTS.md` with the repository's own rules.
- A conventions skill and an environments skill, named in `project.conventionsSkill` and
  `project.environmentsSkill`. They hold what the kit cannot know: the test pyramid, data
  policy, navigation helpers, environments, rate limits and health checks.
- Its practice skills, named under `practices` (optional): `scenarioStyle` for how
  scenarios are worded (BDD, arrange-act-assert, a house style) and `specSource` for the
  product spec format `/test-specify` imports (Spec Kit, OpenSpec, a tracker). Keep them
  in the repository's skills folder, or install an optional practice plugin from the
  kit's marketplace (see the kit README). With none named, the agents use the
  neutral defaults in the policy.
- `specCheck.requirementId`, `specCheck.actors` and `specCheck.stepAgreement` when the
  repository's ids, actors or step style differ from the defaults (`#142`, `visitor` and
  `client`, steps mirrored in `test.step`).
- Its spec templates at `paths.specTemplates`, starting from
  [`skills/agentic-testing/templates/`](skills/agentic-testing/templates/).
- The `playwright-test` MCP server in `.mcp.json`. The planner and the generator use it for the
  browser. The plugin does not bundle it, because it needs your Playwright config, and a
  bundled server gets a different tool name.
- A seed test (`paths.seedSpec`) and an explore test (`paths.exploreSpec`) in a
  Playwright project named by `playwright.seedProject`.
- The `agentic` tool, the spec check and the mutation audit from the
  kit's npm package, wired to `commands.agentic`, `commands.specCheck` and
  `commands.mutationAudit`
  ([how to install it](../../docs/org-rollout.md#wire-the-command-line-tools)). The audit
  also needs a [mutation fixture](skills/agentic-setup/references/mutation-fixture.md).

## Optional integrations

Test-management and tracing integrations ship as separate plugins in the same marketplace. Core works
without them: agents consult the skills listed in `integrations` in
`agentic.config.json` and say what they could not check when none applies.

## Hooks

[`hooks/hooks.json`](hooks/hooks.json) registers the scripts with `${CLAUDE_PLUGIN_ROOT}`.
Do not also register them in the repository's `.claude/settings.json`, or each hook runs
twice. Agent names may arrive as `pw-agentic-core:<agent>`; the hooks scope by the part
after the colon. Details: [`hooks/README.md`](hooks/README.md).

## Versioning

The plugin version is in [`.claude-plugin/plugin.json`](.claude-plugin/plugin.json) and
follows the kit's versioning rules in [CONTRIBUTING.md](../../CONTRIBUTING.md#versioning-and-releases).
