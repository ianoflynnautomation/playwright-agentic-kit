# Playwright Agentic Kit

[![Check](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml/badge.svg)](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Spec-driven Playwright acceptance testing with AI agents. Feature specs are the source of
truth. Specialist agents plan, write, heal and review tests against them, while guardrail
hooks and a human approval gate keep every change reviewable.

The kit is a [Claude Code](https://code.claude.com) plugin marketplace. Adapters for GitHub
Copilot, OpenAI Codex and Grok are included.

## Features

- **Five specialist agents:** planner, UI test generator, API tester, investigator and an
  independent read-only reviewer. An agent exists only where the permissions or the context must
  differ: the investigator finds the cause of a failure and cannot change the test, and the
  generator or the API tester then makes the repair.
- **Guided setup:** `/pw-agentic-core:agentic-setup` writes the config and the seed tests, and a doctor
  script says what is still missing.
- **Orchestrator commands:** `/cover-spec <feature>` plans scenarios, waits for
  your approval, implements them and has them reviewed. `/resume-spec <feature>`
  implements scenarios already marked approved that still have no test. `/triage`
  classifies a failed run before any repair, and never repairs an application defect.
  `/audit <feature>` measures whether the UI tests catch wrong data. `/explore`,
  from the optional `pw-agentic-explore` plugin, runs one chartered session. Those two stay
  outside `/cover-spec`: a candidate title is accepted later, in the planner or `/cover-spec`.
- **A phased, spec-driven flow:** for teams that work in Spec Kit style phases,
  `/test-specify` → `/test-plan` → `/test-tasks` → `/test-implement` → `/test-validate`
  does the same work as `/cover-spec` one reviewed artifact at a time. See
  [docs/phased-workflow.md](docs/phased-workflow.md).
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

failed run ─▶ /triage classifies ─▶ you approve ─▶ investigator ─▶ generator or API tester
                                └── application defect: report only, no repair

approved backlog ─▶ /resume-spec ─▶ you confirm ─▶ generator or API tester ─▶ reviewer

product spec ─▶ /test-specify ─▶ /test-plan ─▶ /test-tasks (you approve) ─▶ /test-implement ─▶ /test-validate

/audit <feature> ─▶ investigator       ─▶ you accept a gap ─▶ /cover-spec
/explore         ─▶ exploratory tester ─▶ you accept a candidate ─▶ /cover-spec
```

Each scenario in a feature spec names the requirement it covers and the independent
oracle for its expected result. Scenario titles are test titles, and the spec check fails
the build when the two drift apart.

## Requirements

- Claude Code 2.1.324 or later, or Copilot, Codex or Grok through the [adapters](adapters/README.md)
- A Playwright Test suite written in TypeScript
- Node.js 22 or later

## Quick start

1. Add the kit as a dev dependency, pinned to a release tag:

   ```sh
   npm install --save-dev "github:ianoflynnautomation/playwright-agentic-kit#v3.1.0"
   echo "allow-git=root" >> .npmrc
   ```

   npm 12 refuses git dependencies without that `.npmrc` line. It allows the ones your own
   `package.json` names, and no others.

2. Turn the plugin on in `.claude/settings.json`, and commit the file:

   ```json
   {
     "extraKnownMarketplaces": {
       "playwright-agentic-kit": {
         "source": { "source": "directory", "path": "./node_modules/playwright-agentic-kit" }
       }
     },
     "enabledPlugins": { "pw-agentic-core@playwright-agentic-kit": true }
   }
   ```

   Contributors run `npm ci` and trust the folder when Claude Code asks. They install nothing else, and the
   lockfile gives everyone the same commit. Without npm, [install it from the
   marketplace](docs/org-rollout.md#install-without-npm).

3. Restart Claude Code and run the setup. If it does not know the command, restart once more: the first
   session on a machine registers the kit in the background. It shows you each file before it writes it:

   ```text
   /pw-agentic-core:agentic-setup
   ```

   It creates `agentic.config.json`, the seed and explore tests, the `playwright-test` entry in
   `.mcp.json` that the planner and generator use for the browser, and the spec templates.
   Every config key has a default, so the file holds only what differs:

   ```json
   {
     "$schema": "./node_modules/playwright-agentic-kit/plugins/pw-agentic-core/schema/agentic.config.schema.json",
     "paths": { "featureSpecs": "specs/features", "featureTests": "tests/features" },
     "playwright": { "uiConfig": "playwright.config.ts", "seedProject": "chromium" },
     "commands": { "specCheck": "npm run spec:check", "lint": "npm run lint" },
     "protectedPaths": [{ "glob": "src/generated/**", "reason": "Generated from the API contract." }],
     "project": { "issueRepository": "your-org/your-app", "productionHosts": ["shop.example.com"] }
   }
   ```

   The [schema](plugins/pw-agentic-core/schema/agentic.config.schema.json) documents every key.

4. Add the [command-line tools](docs/org-rollout.md#wire-the-command-line-tools) to your
   `package.json` scripts. The same dependency provides them, and CI runs them too.

5. Run the orchestrator:

   ```text
   /cover-spec checkout
   /resume-spec checkout
   /triage
   /audit checkout
   /explore checkout
   ```

The agents do better with an `AGENTS.md` and two skills of your own, named in
`project.conventionsSkill` and `project.environmentsSkill`: your test conventions, and how
your environments run. See
[what a repository provides](plugins/pw-agentic-core/README.md#what-a-repository-provides).

The kit prescribes no scenario style, spec framework, design pattern or tag scheme. Name
the skills that hold your team's choices in `practices` (`scenarioStyle`, `specSource`),
from your own skills folder or an optional plugin such as `pw-agentic-bdd` or `pw-agentic-specs`. With none
named, the agents use neutral defaults. The spec checker's id pattern, actors and step
matching are set under `specCheck`.

To bring in several teams, see [Roll the kit out across a company](docs/org-rollout.md).

## Agents

| Agent                           | Use it to                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| `playwright-test-planner`       | Turn requirements into scenarios in the feature spec                                  |
| `playwright-test-generator`     | Implement an approved UI scenario, or repair a diagnosed UI test                      |
| `playwright-api-tester`         | Write or repair API acceptance tests                                                  |
| `playwright-test-investigator`  | Find why a test fails or is flaky, or what wrong data the tests miss; changes no test |
| `playwright-exploratory-tester` | Run a chartered bug hunt (optional plugin `pw-agentic-explore`)                       |
| `playwright-test-reviewer`      | Review test changes read-only and rank the findings                                   |

## What's in the repository

| Path                                                                 | Contents                                                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [`plugins/pw-agentic-core`](plugins/pw-agentic-core/README.md)       | Agents, `/cover-spec`, `/resume-spec`, the `/test-*` phases, `/triage`, `/audit`, hooks, policy and skills |
| [`plugins/pw-agentic-bdd`](plugins/pw-agentic-bdd/README.md)         | Optional: a BDD scenario-style skill (`playwright-bdd`)                                                    |
| [`plugins/pw-agentic-specs`](plugins/pw-agentic-specs/README.md)     | Optional: spec-source skills for Spec Kit and OpenSpec                                                     |
| [`plugins/pw-agentic-explore`](plugins/pw-agentic-explore/README.md) | Optional: `/explore`, the exploratory tester and its skill                                                 |
| [`plugins/pw-agentic-quality`](plugins/pw-agentic-quality/README.md) | Optional: visual and design QA, and accessibility testing                                                  |
| [`plugins/pw-agentic-squash`](plugins/pw-agentic-squash/README.md)   | Optional: Squash TM test-management integration                                                            |
| [`plugins/pw-agentic-tracing`](plugins/pw-agentic-tracing/README.md) | Optional: join failed attempts to backend traces or logs                                                   |
| [`packages/agentic-tools`](packages/agentic-tools/)                  | The `agentic`, `agentic-spec-check`, `agentic-mutation-audit` and `agentic-doctor` CLIs                    |
| [`adapters/`](adapters/README.md)                                    | The agents for GitHub Copilot, OpenAI Codex and Grok                                                       |
| [`workflows/`](workflows/README.md)                                  | GitHub Agentic Workflows for spec review and test repair in CI                                             |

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
