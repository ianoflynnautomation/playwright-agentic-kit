# Hooks

`hooks.json` registers these scripts when the plugin is enabled. Each script reads the
repository's `agentic.config.json`. They need Node.js and nothing else.

| Script                    | Event          | What it does                                                                                                                                                                                  |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-tool-guard.mjs`      | `PreToolUse`   | For every agent: denies commits and pushes, test runs against production, and reads or searches of `.env.<name>` and `paths.authState`. For the kit's agents: also enforces the scopes below. |
| `guard-edit.mjs`          | `PreToolUse`   | Denies edits to `.env` files, run output, `*.lock.yml` workflows, `paths.authState` and `protectedPaths`. While `agentic.config.json` is invalid, it allows an edit to that file only.        |
| `format-after-write.mjs`  | `PostToolUse`  | Runs the repository's Prettier on a changed file, when Prettier is installed.                                                                                                                 |
| `subagent-stop.mjs`       | `SubagentStop` | Sends a kit agent back once when its hand-off lacks a section, a valid status or an evidence marker. It checks structure, not truth.                                                          |
| `precompact-workflow.mjs` | `PreCompact`   | Adds the file at `paths.workflowLedger` to the compaction context.                                                                                                                            |

## Agent scopes

| Agent              | May write under                                             | May run                                                                 |
| ------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| Planner            | `featureSpecs`                                              | No shell                                                                |
| Generator          | `featureTests`, `featureSpecs`, `uiSources`, `sharedTests`  | Configured `commands`, `npx playwright test`, `npx playwright cli`      |
| API tester         | `featureTests`, `featureSpecs`, `apiSources`, `sharedTests` | Configured `commands`, `npx playwright test`                            |
| Healer             | `featureTests`, `uiSources`, `sharedTests`                  | Same as the generator, and `gh issue list`, `view`, `create`, `comment` |
| Flake hunter       | `featureTests`, `uiSources`, `apiSources`, `sharedTests`    | Same as the generator                                                   |
| Exploratory tester | `explorationReports`                                        | `npx playwright cli`, the explore test, read-only `curl`, `gh issue`    |
| Mutation auditor   | `mutationReports`                                           | `commands.mutationAudit`, `npx playwright test`, `npx playwright cli`   |
| Reviewer           | Nothing                                                     | Read-only git, lint, type check, spec check, `playwright test --list`   |

The folder names are keys under `paths`. Every scope except the planner's also allows read
commands such as `grep` and `cat`. For a scoped agent the guard refuses command chaining,
redirects, command substitution (also inside double quotes), snapshot updates, added retries, a
changed `--timeout`, and options that write a file or run another program. `gh issue create` and
`comment` need `--repo` with the value of `project.issueRepository`. To let the writers run another command, add it to `commands` in
`agentic.config.json`.

## What a change may contain

A write inside an agent's folders is still refused when it breaks one of these rules:

| Agent                                          | Refused                                                                                                                                        |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Generator, API tester                          | In a feature spec: adding, changing or removing a `####` block. They add the numbered title.                                                   |
| Planner                                        | Adding `- Status: approved`, and changing or removing a block that has it. Only the user approves, through a command.                          |
| Generator, API tester, healer and flake hunter | In test code: a new `.skip`, `.only`, `.fixme` or `.fail`, `@quarantine`, `waitForTimeout`, `networkidle`, `force: true` or a `retries` value. |

What a file already contains may stay. The main session is not scoped, because the commands
record the user's approval there.

## Limits

The hooks are guardrails, not a sandbox. They read command text with regular expressions, so
a script that commits, or a test config that points at production, gets past them. They do not
see a weaker assertion either, such as `toBeVisible` in place of `toHaveText`: the reviewer does.

- List your production hosts in `project.productionHosts`. Without it, only commands that
  contain the word `prod` or `production` are refused.
- Do not give a session credentials that could harm production.
- Keep your CI checks and branch protection.

A false denial is possible too. Prose inside a shell heredoc is read as commands, so a
document that describes a commit or a production run can be refused. Write that file with the
edit tools instead.

## Register them once

With the plugin installed, do not also register the scripts in `.claude/settings.json`, or
each one runs twice. The `agentic-setup` doctor reports that. A repository that uses the kit
as a submodule copies the entries from `hooks.json` instead, and replaces
`${CLAUDE_PLUGIN_ROOT}` with the path to the plugin folder. Compare the matchers after each
upgrade.

`tests/hooks.test.mjs` and `tests/hook-guardrails.test.mjs` in the kit cover the decisions.
