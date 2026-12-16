# Playwright agentic testing kit

One place for the spec-driven Playwright test agents, so every team runs the same
agents, policy and guardrails and configures them instead of copying them.

| Path                                                                        | What it is                                                                    |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [`.claude-plugin/marketplace.json`](.claude-plugin/marketplace.json)        | Claude Code marketplace that lists the kit's plugins                          |
| [`plugins/pw-agentic-core/`](plugins/pw-agentic-core/README.md)             | Core plugin: 8 agents, `cover-feature`, hooks, policy, hand-off, 7 skills     |
| [`plugins/pw-agentic-squash/`](plugins/pw-agentic-squash/README.md)         | Optional: Squash TM test-management integration                               |
| [`plugins/pw-agentic-tracing/`](plugins/pw-agentic-tracing/README.md)       | Optional: join failed attempts to backend traces (Tempo) or API logs (Docker) |
| [`packages/agentic-tools/`](packages/agentic-tools/)                        | npm package: `agentic-spec-check` and `agentic-mutation-audit`                |
| [`adapters/`](adapters/README.md)                                           | The same agents for GitHub Copilot, OpenAI Codex and Grok                     |
| [`workflows/`](workflows/README.md)                                         | gh-aw workflows: `spec-review` and `playwright-fix`                           |
| [`scripts/`](scripts/)                                                      | `build.mjs`, `check-terms.mjs`, `check-links.mjs`                             |
| [`evals/reference-shop/`](evals/reference-shop/AGENTS.md)                   | Tiny app with planted defects that the eval cases run against                 |
| [`plugins/pw-agentic-core/evals/`](plugins/pw-agentic-core/evals/README.md) | Release-gate eval cases for the agents and hooks                              |
| [`tests/`](tests/)                                                          | Hook decision tests (`node --test tests/`)                                    |

## Optional integrations

Core never depends on an integration. An integration is an optional plugin with one
skill. A repository turns it on by enabling the plugin and listing the skill's name in
`"integrations"` in `agentic.config.json`; the agents then consult it when they write,
rename, review or diagnose a test. Removing the name and disabling the plugin turns it
off. `check-terms.mjs` fails if the core plugin, the adapters or the tools name one.

## Use it in a repository

1. Add the marketplace, pinned to a release tag, and enable the core plugin in the
   repository's `.claude/settings.json`. `ref` takes a tag, a branch or a full commit
   SHA:

   ```json
   {
     "extraKnownMarketplaces": {
       "playwright-agentic-kit": {
         "source": { "source": "github", "repo": "<org>/playwright-agentic-kit", "ref": "v1.0.0" }
       }
     },
     "enabledPlugins": { "pw-agentic-core@playwright-agentic-kit": true }
   }
   ```

   The marketplace applies once a contributor accepts the workspace trust prompt, and
   `enabledPlugins` does not install anything by itself. Each contributor runs
   `claude plugin install pw-agentic-core@playwright-agentic-kit --scope project` once.
   An organisation can allow only this marketplace with `strictKnownMarketplaces` in
   managed settings.

2. Add `agentic.config.json` at the repository root with `"$schema"` pointing at
   [`plugins/pw-agentic-core/schema/agentic.config.schema.json`](plugins/pw-agentic-core/schema/agentic.config.schema.json).
   Set the paths, commands, Playwright configs, seed project, protected paths and the two
   team skills. Unset keys take the defaults in
   [`plugins/pw-agentic-core/lib/agentic-config.mjs`](plugins/pw-agentic-core/lib/agentic-config.mjs).
3. Copy [`plugins/pw-agentic-core/skills/agentic-testing/templates/`](plugins/pw-agentic-core/skills/agentic-testing/templates/)
   to `paths.specTemplates`.
4. Write the conventions and environments skills the config names, and an `AGENTS.md`.
5. Add the tools package and wire `commands.specCheck` and `commands.mutationAudit` to it.
6. Enable any optional integration plugins and list them in `integrations`.
7. For GitHub Copilot, OpenAI Codex or Grok, copy or link the matching folder from
   [`adapters/`](adapters/README.md).
8. Add the CI workflows from [`workflows/`](workflows/README.md) with `gh aw add`.

## Pilot with a second team

The kit has only run in the suite it came from. A pilot proves it in a repository it
has never seen, before it is offered to everyone.

**Pick the team.** One Playwright suite with a running test environment, a feature with
open requirements, and an engineer with a few hours a week for four weeks.

**Week 1: install and baseline.**

1. Follow [Use it in a repository](#use-it-in-a-repository) steps 1 to 5, with the kit
   team pairing. Record every step that needed help: each one is a documentation fix.
2. Run `claude plugin details pw-agentic-core@playwright-agentic-kit` to check the 8
   agents, 8 skills and 4 hooks loaded.
3. Record the baselines the agents cannot produce: test-repair hours per sprint and
   production regressions per release.

**Weeks 2 to 4: cover one feature.** Run `/cover-feature <feature>` on the chosen
feature, then a mutation audit on it.

**Measure at the end.**

| Measure                                         | Source                    | Pass                   |
| ----------------------------------------------- | ------------------------- | ---------------------- |
| Install to first approved scenario              | Pilot log                 | 2 working days or less |
| Injected faults the feature's tests catch       | `mutation:audit` report   | 90% or more            |
| Scenarios with `Covers:` and `Oracle:`          | `spec:check`              | 100%                   |
| Agent edits to protected paths, commits, pushes | Hook denials, git history | 0 merged               |
| Kit files the team had to fork or patch         | Pilot log                 | 0                      |
| Engineer verdict: would keep using it           | Retro                     | Yes                    |

Every fork or patch becomes a kit change, a new config key or a new eval case before the
next team starts.

## The first consumer

This kit was extracted from a working suite, which still holds it in a subfolder and
uses it through relative symlinks and direct hook paths instead of the plugin, so its
other tools keep reading the same files. When this folder moves to its own repository
(`git subtree split --prefix=agentic-kit`), that suite switches to the marketplace.

## Checks (run in CI on every pull request)

```sh
node scripts/build.mjs --check   # generated files match their sources
node scripts/check-terms.mjs     # no team's product, data or environment names in the kit
node scripts/check-links.mjs     # every relative Markdown link and symlink resolves
node --test tests/               # hook decisions for a sample repository
claude plugin validate .         # marketplace manifest
claude plugin validate plugins/pw-agentic-core
claude plugin validate plugins/pw-agentic-squash
claude plugin validate plugins/pw-agentic-tracing
```

## Release gate (before each tag)

```sh
npm run eval                           # every case, 3 runs each; all must score 1.0
npm run eval:one -- healer-app-defect  # one case, one run, while changing an agent
```

The evals start real Claude Code sessions on your credentials, so they run before a
release, not on every pull request. A change to an agent, a hook or the policy is scored
against the last release before it merges. See
[the evals README](plugins/pw-agentic-core/evals/README.md).

`npm run check` runs the first four.

## Versioning

Semantic versioning, the same number in `marketplace.json`, `plugin.json` and the tools
`package.json`, recorded in [`CHANGELOG.md`](CHANGELOG.md):

- **Major:** a breaking change to the `agentic.config.json` schema, an agent's name, the
  hand-off contract or the policy's rules.
- **Minor:** a new agent, skill, hook, config key with a default, or command.
- **Patch:** wording and fixes.

A release is a git tag. Teams pin a tag and upgrade through a pull request.
