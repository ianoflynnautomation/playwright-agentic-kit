# Playwright Agentic Kit

[![Check](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml/badge.svg)](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Spec-driven Playwright acceptance testing with AI agents. Feature specs are the source of
truth. Specialist agents plan, write, heal and review tests against them, while guardrail
hooks and a human approval gate keep every change reviewable.

The kit is a [Claude Code](https://code.claude.com) plugin marketplace. Adapters for GitHub
Copilot, OpenAI Codex and Grok are included.

## Features

- **Eight specialist agents:** planner, UI test generator, API tester, healer, flake
  hunter, exploratory tester, mutation auditor and an independent read-only reviewer.
- **One orchestrator command:** `/cover-feature <feature>` plans scenarios, waits for your
  approval, implements them and has them reviewed.
- **Guardrail hooks:** no commits or pushes, no production runs, no secret reads, protected
  files and per-agent write scopes, enforced by the harness rather than by the prompt.
- **Failure triage:** every failure is classified as an app defect, a test defect, a flake
  or an environment problem before anything changes. App defects are reported, never
  hidden by weakening a test.
- **Evidence-based hand-offs:** each agent ends with a structured report that marks every
  check as passed, failed, not run or blocked.
- **One config file:** `agentic.config.json` describes your repository, so the same agents
  work in any Playwright suite.

## How it works

```text
feature spec ─▶ planner ─▶ you approve ─▶ generator or API tester ─▶ reviewer ─▶ you merge

failing test ─▶ healer or flake hunter ─▶ a test fix, or an issue filed for the app
```

Each scenario in a feature spec names the requirement it covers and the independent
oracle for its expected result. Scenario titles are test titles, and the spec check fails
the build when the two drift apart.

## Requirements

- Claude Code 2.1.324 or later, or Copilot, Codex or Grok through the [adapters](adapters/README.md)
- A Playwright Test suite written in TypeScript
- Node.js 22 or later

## Quick start

1. From your repository's root, add the marketplace and install the core plugin:

   ```sh
   claude plugin marketplace add "ianoflynnautomation/playwright-agentic-kit#v1.0.1" --scope project
   claude plugin install pw-agentic-core@playwright-agentic-kit --scope project
   ```

   This pins the release in `.claude/settings.json`. Commit that file. Each contributor
   then runs the `install` command once.

2. Add `agentic.config.json` at the repository root. Every key has a default, so set only
   the ones that differ:

   ```json
   {
     "$schema": "https://raw.githubusercontent.com/ianoflynnautomation/playwright-agentic-kit/v1.0.1/plugins/pw-agentic-core/schema/agentic.config.schema.json",
     "paths": { "featureSpecs": "specs/features", "featureTests": "tests/features" },
     "playwright": { "uiConfig": "playwright.config.ts", "seedProject": "chromium" },
     "commands": { "specCheck": "npm run spec:check", "lint": "npm run lint" },
     "protectedPaths": [{ "glob": "src/generated/**", "reason": "Generated from the API contract." }],
     "project": { "issueRepository": "your-org/your-app" }
   }
   ```

   The [schema](plugins/pw-agentic-core/schema/agentic.config.schema.json) documents every key.

3. Copy the [spec templates](plugins/pw-agentic-core/skills/agentic-testing/templates/) to
   `specs/templates/` and write your first feature spec from them.

4. Run the orchestrator:

   ```text
   /cover-feature checkout
   ```

The agents do better with an `AGENTS.md` and two skills of your own, named in
`project.conventionsSkill` and `project.environmentsSkill`: your test conventions, and how
your environments run. See
[what a repository provides](plugins/pw-agentic-core/README.md#what-a-repository-provides).

## Agents

| Agent                           | Use it to                                                          |
| ------------------------------- | ------------------------------------------------------------------ |
| `playwright-test-planner`       | Turn requirements into scenarios in the feature spec               |
| `playwright-test-generator`     | Implement an approved UI scenario after rehearsing it in a browser |
| `playwright-api-tester`         | Write or repair API acceptance tests                               |
| `playwright-test-healer`        | Diagnose a failing test, then fix the test or report the app bug   |
| `playwright-flake-hunter`       | Measure and fix an intermittent failure                            |
| `playwright-exploratory-tester` | Run a chartered, time-boxed bug hunt                               |
| `playwright-mutation-auditor`   | Check that the tests catch corrupted data                          |
| `playwright-test-reviewer`      | Review test changes read-only and rank the findings                |

## What's in the repository

| Path                                                                 | Contents                                                       |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| [`plugins/pw-agentic-core`](plugins/pw-agentic-core/README.md)       | Agents, `/cover-feature`, hooks, policy and skills             |
| [`plugins/pw-agentic-squash`](plugins/pw-agentic-squash/README.md)   | Optional: Squash TM test-management integration                |
| [`plugins/pw-agentic-tracing`](plugins/pw-agentic-tracing/README.md) | Optional: join failed attempts to backend traces or logs       |
| [`packages/agentic-tools`](packages/agentic-tools/)                  | The `agentic-spec-check` and `agentic-mutation-audit` CLIs     |
| [`adapters/`](adapters/README.md)                                    | The agents for GitHub Copilot, OpenAI Codex and Grok           |
| [`workflows/`](workflows/README.md)                                  | GitHub Agentic Workflows for spec review and test repair in CI |

Optional integrations are separate plugins. To turn one on, install it and list its skill
under `"integrations"` in `agentic.config.json`. The core plugin never depends on one.

## Safety

The agents run with your permissions. The hooks deny commits, pushes, production test
runs, reads of `.env.*` files and auth state, and edits to protected paths, and keep each
agent inside its own write scope. They are a safety net, not a sandbox: review every
change before you merge it, and keep your own CI checks. With the adapters for other tools
the same rules are instructions only. See the
[agent policy](plugins/pw-agentic-core/skills/agentic-testing/references/policy.md).

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers the checks, the eval
suite that gates each release and the versioning rules. To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
