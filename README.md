# Playwright Agentic Kit

[![Check](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml/badge.svg)](https://github.com/ianoflynnautomation/playwright-agentic-kit/actions/workflows/check.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Spec-driven Playwright acceptance testing with AI agents. Feature specs are the source of
truth. Specialist agents plan, write, repair and review tests against them. You approve each
scenario, hooks limit what each agent can do, and a merge check fails when a change weakens a test.

The kit is a [Claude Code](https://code.claude.com) plugin marketplace. Adapters for GitHub
Copilot, OpenAI Codex and Grok are included.

## Features

- **Five specialist agents:** planner, UI test generator, API tester, investigator and a read-only
  reviewer. An agent exists only where the permissions or the context must differ: the investigator
  finds the cause of a failure and cannot change the test, and a writer then makes the repair.
- **Recorded approvals:** you approve a scenario by its id, and the kit stores a hash of it. Editing its
  oracle, steps or expected results ends the approval, and the spec check fails until you approve it again.
- **A merge check against weaker tests:** `agentic gate` finds removed or loosened assertions, skips,
  retries, longer timeouts and edited scenarios. See [docs/integrity-gate.md](docs/integrity-gate.md).
- **Proof, not claims:** `agentic prove` runs the test itself. A test counts as proven when it fails with its
  assertion broken on purpose and then passes every repeat.
- **Application defects stay visible:** a scenario that the application contradicts is marked `held`. Its
  test stays as it is, and the coverage file shows the gap. No agent weakens a test to make it pass.
- **Guardrail hooks:** no commits or pushes, no production runs, no secret reads, protected
  files and per-agent write scopes, enforced by the harness rather than by the prompt.
- **Two ways to work:** one command that stops for your approval, or a
  [phased flow](docs/phased-workflow.md) in the style of Spec Kit with one reviewed artifact at a time.
- **One config file:** `agentic.config.json` describes your repository, so the same agents
  work in any Playwright suite.

## How it works

```text
feature spec ─▶ planner ─▶ you approve ─▶ generator or API tester ─▶ reviewer ─▶ you merge
                                                     └── the application is wrong: held, and reported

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
   echo "allow-git=root" >> .npmrc
   npm install --save-dev "github:ianoflynnautomation/playwright-agentic-kit#v3.1.1"
   ```

   npm 12 refuses git dependencies without that `.npmrc` line. It allows the ones your own
   `package.json` names, and no others. To move to a later release, see
   [Upgrade the kit](docs/org-rollout.md#upgrade-the-kit).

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

3. Restart Claude Code and run the setup. It shows you each file before it writes it:

   ```text
   /pw-agentic-core:agentic-setup
   ```

   If Claude Code does not know the command, restart it once more: the first session on a machine loads
   the kit in the background. For `claude -p` and CI, set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`.

   The setup creates `agentic.config.json`, the seed and explore tests, the `playwright-test` entry in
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

5. Cover one small feature:

   ```text
   /pw-agentic-core:cover-spec checkout
   ```

   It adds proposed scenarios to the feature spec and stops. No test is written until you approve them.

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

## Commands

In Claude Code, put the plugin's name in front: `/pw-agentic-core:triage`, `/pw-agentic-explore:explore`.

| Command                                                                           | What it does                                                                            |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `/cover-spec <feature>`                                                           | Plans scenarios, waits for your approval, implements them and has them reviewed         |
| `/resume-spec <feature>`                                                          | Implements approved scenarios that still have no test                                   |
| `/triage`                                                                         | Classifies a failed run, and repairs a test only after your yes                         |
| `/audit <feature>`                                                                | Measures whether the UI tests catch wrong data                                          |
| `/explore`                                                                        | Runs one chartered exploratory session (optional plugin `pw-agentic-explore`)           |
| `/test-specify`, `/test-plan`, `/test-tasks`, `/test-implement`, `/test-validate` | The same work as `/cover-spec`, one [reviewed phase](docs/phased-workflow.md) at a time |

The `agentic` command-line tool holds the facts that the agents would otherwise have to claim. You and
CI run it too:

| Command                          | What it does                                                           |
| -------------------------------- | ---------------------------------------------------------------------- |
| `agentic status`, `show`         | Show where each scenario stands, or print one                          |
| `agentic approve`, `revoke`      | Record or remove your approval                                         |
| `agentic prove --red`, `--green` | Run a test and record the result as evidence                           |
| `agentic hold`, `release`        | Mark a scenario that the application contradicts, and end the hold     |
| `agentic measure`, `classify`    | Measure a test's failure rate, and group a run's failures              |
| `agentic gate`, `accept`         | Check a change for weaker tests, and let one finding through on record |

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
| [`packages/agentic-tools`](packages/agentic-tools/)                  | The `agentic`, `agentic-spec-check`, `agentic-mutation-audit` and `agentic-doctor` command-line tools      |
| [`adapters/`](adapters/README.md)                                    | The agents for GitHub Copilot, OpenAI Codex and Grok                                                       |
| [`workflows/`](workflows/README.md)                                  | GitHub Agentic Workflows for spec review and test repair in CI                                             |

Optional integrations are separate plugins. To turn one on, install it and list its skill
under `"integrations"` in `agentic.config.json`. The core plugin never depends on one.

## Safety

The agents run with your permissions. The hooks deny commits, pushes, production test
runs, reads of `.env.*` files and auth state, and edits to protected paths, and keep each
agent inside its own write scope. They do not run until `npm ci` has installed the kit and you have trusted
the folder. They are a safety net, not a sandbox: review every change before you merge it.

Two settings on your Git host make the merge check count: make the CI job that runs `agentic gate --strict` a
required check, and add code owners for `paths.approvals` and `agentic.config.json`.

With the adapters for other tools
the same rules are instructions only. See the
[agent policy](plugins/pw-agentic-core/skills/agentic-testing/references/policy.md).

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers the checks, the eval
suite that gates each release and the versioning rules. To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
