# Roll the kit out across a company

This guide is for the team that owns the kit inside an organisation. A team that only uses it
needs the [quick start](../README.md#quick-start).

## Publish it where every team can read it

1. Fork or mirror this repository into your organisation.
2. Tag each release you approve.
3. In each consuming repository, commit this to `.claude/settings.json`:

   ```json
   {
     "extraKnownMarketplaces": {
       "playwright-agentic-kit": {
         "source": { "source": "github", "repo": "your-org/playwright-agentic-kit", "ref": "<approved tag>" }
       }
     },
     "enabledPlugins": { "pw-agentic-core@playwright-agentic-kit": true }
   }
   ```

The tag pins the version, so a team upgrades when it changes that line and reviews the
[changelog](../CHANGELOG.md). To enable the plugin for everyone, or to allow only approved
marketplaces, put the settings in your managed settings file. See
[plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces).

## Install the command-line tools

The plugin holds the agents, commands, skills and hooks. `agentic`, `agentic-spec-check`,
`agentic-mutation-audit` and `agentic-doctor` must also run in CI and in pre-commit hooks,
where the plugin is not present. They are in `packages/agentic-tools`, which is not on the
public npm registry. Choose one:

- **Your package registry.** Remove `"private": true` from the package, change its scope to
  yours, and publish it with each release.
- **A release file.** Run `npm run pack:tools`, attach the `.tgz` to the release, and add its
  URL as a dev dependency.
- **A git submodule.** Add this repository as a submodule and call the scripts by path.

Then wire the scripts in the consuming repository:

```json
{
  "scripts": {
    "agentic": "agentic",
    "spec:check": "agentic-spec-check",
    "mutation:audit": "agentic-mutation-audit",
    "agentic:doctor": "agentic-doctor"
  }
}
```

The agents run `commands.agentic` too; its default is `npm run agentic --`. See
[the integrity gate](integrity-gate.md) for what it reports, the CI step and who should own the
approval records.

## Bring in one team

1. Run `/pw-agentic-core:agentic-setup`. It reads the repository, asks for the values no file
   shows, writes the missing files and runs the doctor.
2. Set `project.productionHosts`. Until it is set, only commands with the word `prod` or
   `production` are refused.
3. Write two short skills and name them in the config: the suite's conventions, and how its
   environments run. The agents work without them, but they then follow only `AGENTS.md`.
4. Run `/cover-spec` on one small feature. Review the result as you would a new colleague's.
5. Add `agentic-doctor`, the spec check and the integrity gate to CI, and make `paths.approvals` a
   code-owned folder.

Start with one or two teams. The kit has run on one real suite and on the small shop used by
the evals, so expect a new stack to find assumptions we have not met.

## What each team owns

| The kit owns                             | The team owns                                             |
| ---------------------------------------- | --------------------------------------------------------- |
| Agents, commands, hooks, policy          | `agentic.config.json` and `AGENTS.md`                     |
| Style-neutral Playwright and test skills | Conventions, environments and scenario-style skills       |
| Spec templates to start from             | Its copy of the templates, and every feature spec         |
| The approval and evidence formats        | Who may approve a scenario, and what enters a merge check |

Never edit an installed kit file. Put a local rule in the team's own skill, which wins where
it is more specific. Send a rule that every team needs back to the kit.

## Which agent does what

| Question                                  | Use                                            |
| ----------------------------------------- | ---------------------------------------------- |
| What should we test for this feature?     | `/cover-spec`, or the `/test-*` phases         |
| Why is the run red?                       | `/triage`, always before a repair              |
| Would our tests notice wrong data?        | `/audit <feature>`                             |
| What did nobody think of?                 | `/explore` (plugin `pw-agentic-explore`)       |
| Does this page match the design?          | `/explore <design charter>`, then visual tests |
| Is this test change good enough to merge? | `playwright-test-reviewer`                     |

### Why there is no design QA agent

We looked at adding one, for each of its two meanings.

**Test design** is already owned. The planner designs scenarios, the `test-design` skill holds
the principles, and the reviewer checks the result with a fresh context. A second designer
would give one decision two owners.

**Visual design QA** is a real need, but it is a charter and not a new role. It needs the
browser, a read-only view of the tests, a report and confirmed defects, which is what the
exploratory tester has. Install `pw-agentic-explore`, give it a design charter, and install `pw-agentic-quality` for the
visual and accessibility skills. A regression test for what it finds goes through the planner
and the generator like any other scenario.

Add a separate agent when both of these are true: several teams have a design source a tool can
read, such as exported tokens or frames, and they want the full theme, breakpoint and state
matrix checked on a schedule. That is a systematic conformance check with its own pass
criteria, and it no longer fits a time-boxed session.

## Cost and models

The core plugin adds about 2,300 tokens to every session. `npm run context:budget` measures it
and fails when it passes the budget. The planner and the writers run on Sonnet. The reviewer, the investigator and the explorer
run on Opus. Each agent has a turn limit. At the limit it returns partial work, and Claude can
resume it.

## Known limits

- The hooks are guardrails, not a sandbox. See [their limits](../plugins/pw-agentic-core/hooks/README.md#limits).
- The hooks run in Claude Code and Grok. In Copilot and Codex the same rules are text only.
- Issue filing uses the GitHub CLI. A team on another tracker leaves `issueRepository` unset
  and files from the hand-off.
- The mutation audit covers list responses, and each suite must supply
  [the fixture](../plugins/pw-agentic-core/skills/agentic-setup/references/mutation-fixture.md).
- No agent writes load tests or security tests. The API skill covers who may call what, and
  `devtools` covers page speed, but neither replaces a specialist tool.
