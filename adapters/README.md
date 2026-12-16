# Adapters for other agent tools

The procedures live once, in [`plugins/pw-agentic-core/agents/`](../plugins/pw-agentic-core/agents/).
`node scripts/build.mjs` generates the Copilot and Codex files from them, and the Grok
files' front matter. `node scripts/build.mjs --check` fails when any of them is stale.

| Tool           | Folder                               | Install in a repository as       | Generated            |
| -------------- | ------------------------------------ | -------------------------------- | -------------------- |
| GitHub Copilot | [`copilot/agents/`](copilot/agents/) | `.github/agents/<name>.agent.md` | Whole file           |
| OpenAI Codex   | [`codex/agents/`](codex/agents/)     | `.codex/agents/<name>.toml`      | Whole file           |
| Grok           | [`grok/agents/`](grok/agents/)       | `.grok/agents/<name>.md`         | Name and description |

All three tools also read the skills from `.agents/skills/` and the repository's
`AGENTS.md`.

## What does not carry over

- **Hooks.** The guardrail hooks run in Claude Code and Grok only. Each generated file
  starts with harness notes that restate the policy's prohibited actions, but nothing
  enforces them. Keep the CI checks (spec check, protected paths, no agent commits) and
  the tool's own permission settings.
- **Tool scopes.** Copilot gets a `tools` list mapped from the Claude agent
  (`search`, `read`, `edit`, `execute`, `playwright-test/*`). Codex custom agents cannot
  restrict tools in the agent file, so the read-only agents say so in their instructions;
  set the sandbox in the Codex session.
- **The browser.** The planner and generator use the `playwright-test` MCP server. Register
  it under that name in the tool's MCP settings (`npx playwright run-test-mcp-server
--config <ui config>`), or those agents fall back to `npx playwright cli`.
- **Models.** Claude model names are not carried over; each tool uses its default.
