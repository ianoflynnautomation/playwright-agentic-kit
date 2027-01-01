# Roll the kit out across a company

This guide is for the team that owns the kit inside an organisation. A team that only uses it
needs the [quick start](../README.md#quick-start).

## Publish it where every team can read it

1. Fork or mirror this repository into your organisation.
2. Tag each release you approve.
3. In each consuming repository, add the kit as a dev dependency at that tag and turn the plugins
   on, as in the [quick start](../README.md#quick-start), with your fork's address.

One dependency holds the plugins, the command-line tools and the adapters, so they cannot drift
apart. A team upgrades when it changes the tag and reviews the [changelog](../CHANGELOG.md).
`enabledPlugins` lists the optional plugins a team wants as well.

Claude Code loads a marketplace in a folder straight from that folder. It does so only after the person
trusts the repository, and in `claude -p` only when the folder is already trusted. Until `npm ci`
has run, the agents and the hooks are absent. The first session on a
machine registers the marketplace in the background, so its first prompt can run without the kit's
commands and agents. For `claude -p` and CI, set `CLAUDE_CODE_SYNC_PLUGIN_INSTALL=1`, which makes the
session wait. To allow only approved marketplaces, use your
[managed settings](https://code.claude.com/docs/en/plugins/org).

### Upgrade the kit

Install the new tag with `--allow-git=all`:

```sh
npm install --save-dev --allow-git=all "github:your-org/playwright-agentic-kit#<new tag>"
npx agentic-doctor
```

Without the flag, npm can stop with `EALLOWGIT`, even with `allow-git=root` in `.npmrc`: npm 11.20 refuses to
replace a git package that is already installed. The flag applies to that one command, so leave `.npmrc`
as it is. It allows every git package in the tree, so check that the lockfile change names only the kit.

Commit `package.json` and `package-lock.json`, then start a new session. CI and the other contributors run
`npm ci` as usual, without the flag.

### Install without npm

Add this repository as a marketplace instead, pinned to the tag:

```sh
claude plugin marketplace add "your-org/playwright-agentic-kit#<approved tag>" --scope project
claude plugin install pw-agentic-core@playwright-agentic-kit --scope project
```

Commit `.claude/settings.json`. Each contributor runs the `install` command once. The command-line
tools are not part of the plugin, so CI and the pre-commit hooks still need them: `npm run pack:tools` in this
repository makes a file to attach to a release or publish to your registry.

### Use Grok, Copilot or Codex as well

See [the adapters](../adapters/README.md).

## Wire the command-line tools

The dependency provides `agentic`, `agentic-spec-check`, `agentic-mutation-audit`, `agentic-doctor`
and, for the tracing plugin, `agentic-trace-correlate`. They run in CI and in pre-commit hooks, where
no plugin is loaded. Add the scripts in the consuming repository:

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

- Claude Code keeps one marketplace of each name per user. In a trusted folder, each session points it at that
  repository's own copy. In a folder you have not trusted, the plugin can load from the repository you used last,
  in that repository's version. Trust the folder first, above all before `claude -p`.
- The hooks are guardrails, not a sandbox. See [their limits](../plugins/pw-agentic-core/hooks/README.md#limits).
- The hooks run in Claude Code and Grok. In Copilot and Codex the same rules are text only.
- Issue filing uses the GitHub CLI. A team on another tracker leaves `issueRepository` unset
  and files from the hand-off.
- The mutation audit covers list responses, and each suite must supply
  [the fixture](../plugins/pw-agentic-core/skills/agentic-setup/references/mutation-fixture.md).
- No agent writes load tests or security tests. The API skill covers who may call what, and
  `devtools` covers page speed, but neither replaces a specialist tool.
