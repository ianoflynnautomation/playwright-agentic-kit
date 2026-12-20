# Playwright agent hooks

This is a deliberately small Claude Code hook set.

## Included

| File                     | Event         | Responsibility                                                  |
| ------------------------ | ------------- | --------------------------------------------------------------- |
| `pre-tool-guard.mjs`     | `PreToolUse`  | Shared command safety, secret protection and named-agent scopes |
| `guard-edit.mjs`         | `PreToolUse`  | Prevent edits to protected/generated files                      |
| `format-after-write.mjs` | `PostToolUse` | Run Prettier on successfully changed files                      |

## Deliberately removed

- The separate `guard-command.mjs`: its shared checks are consolidated into `pre-tool-guard.mjs`.
- Regex scanning of TypeScript for Playwright anti-patterns: comments and strings cause false positives. Put these rules in Oxlint/ESLint or code review.
- Regex-based feature-slice import analysis: use TypeScript-aware lint rules or architecture tests instead.
- The whole-repository `Stop` hook: it can fail unrelated turns because of pre-existing dirty files and duplicates explicit workflow/CI verification.
- `oxlint --fix` after every write: automatic lint fixes can make surprising changes. Run lint explicitly as part of verification.

## Settings example

Merge these entries into `.claude/settings.json` under the existing `hooks` property. Do not replace other project settings.

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|Shell|run_terminal_command|Read|read_file|view_file|Edit|MultiEdit|Write|Delete|NotebookEdit|StrReplace|search_replace|write|delete_file",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-guard.mjs\""
          }
        ]
      },
      {
        "matcher": "Edit|MultiEdit|Write|Delete|NotebookEdit|StrReplace|search_replace|write|delete_file",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/guard-edit.mjs\""
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|MultiEdit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/format-after-write.mjs\""
          }
        ]
      }
    ]
  }
}
```

The tool names in the matchers must match the actual tools exposed by your Claude Code installation and any plugins. Remove aliases you do not use.

## Important scope note

`AGENT_POLICIES` scopes every specialist:

- Reviewer: read-only.
- Planner: writes only under `paths.featureSpecs`, no shell.
- Exploratory tester: writes only under `paths.explorationReports`, restricted shell.
- Mutation auditor: writes only under `paths.mutationReports`, restricted shell.
- Generator: writes under `paths.featureTests`, `paths.featureSpecs`, and `paths.uiSources`. Shell is the configured commands plus `npx playwright test` and `npx playwright cli`.
- API tester: writes under `paths.featureTests`, `paths.featureSpecs`, and `paths.apiSources`. Shell is the configured commands plus `npx playwright test`. No browser CLI and no `gh issue`.
- Healer: the same write roots as the generator. Shell adds `gh issue list`, `view`, `create`, and `comment`.
- Flake hunter: those UI roots plus `paths.apiSources`. Same shell as the generator.

A protected path inside a write root is still refused by `guard-edit.mjs`. Extra commands a writer may run belong in `commands` in `agentic.config.json`. `--update-snapshots` stays denied.

These are guardrails, not a security sandbox. Shell command parsing with regular expressions cannot safely understand every shell construct. Use Claude Code permission rules and OS/container isolation for stronger boundaries. Do not rely on these hooks alone to protect production credentials or infrastructure.

## Recommended additional hooks

Add these only when you have a concrete need:

1. **`SubagentStop`** — validate that a specialist returns the required handoff fields: task, findings, changed files, verification, outstanding issues. This complements the shared agent policy.
2. **`PostToolUseFailure`** — capture failed test/tool commands and attach useful failure context. Do not automatically classify every failure as a product defect.
3. **`PreCompact`** — preserve a short workflow ledger when long sessions compact: current feature, approved scenario titles, statuses, changed files and outstanding blockers.
4. **`TaskCompleted`** — use only if you adopt Claude Code Tasks; prevent completion when required evidence is missing.

For your current sequential slash command, `SubagentStop` and `PostToolUseFailure` are the most useful next additions. A `Stop` hook that runs the entire test suite is not recommended.

## Verification after installation

1. Run `node --check` on each `.mjs` file.
2. Test a permitted read and write for each scoped agent.
3. Test a denied write outside each agent's directory.
4. Test that `.env.local`, `playwright/.auth/` and protected generated paths are denied.
5. Test that ordinary commands containing quoted search text are not accidentally blocked.
6. Run the acceptance-coverage command and confirm the hooks do not interfere with its documented workflow.

Review hook output and Claude Code's hook diagnostics when testing. Hooks execute with your local user permissions.
