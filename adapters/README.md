# Adapters for other agent tools

The procedures live once, in [`plugins/pw-agentic-core/agents/`](../plugins/pw-agentic-core/agents/).
`node scripts/build.mjs` generates the Copilot and Codex files from them, and the Grok
files' front matter. `node scripts/build.mjs --check` fails when any of them is stale.

| Tool           | Folder                               | Install in a repository as       | Generated            |
| -------------- | ------------------------------------ | -------------------------------- | -------------------- |
| GitHub Copilot | [`copilot/agents/`](copilot/agents/) | `.github/agents/<name>.agent.md` | Whole file           |
| OpenAI Codex   | [`codex/agents/`](codex/agents/)     | `.codex/agents/<name>.toml`      | Whole file           |
| Grok           | [`grok/agents/`](grok/agents/)       | `.grok/agents/<name>.md`         | Name and description |

With the kit as an npm dependency, link each folder once and commit the link. It follows the
installed version:

```sh
ln -s ../node_modules/playwright-agentic-kit/adapters/codex/agents .codex/agents
```

The files refer to the procedures and the kit's skills under `node_modules/playwright-agentic-kit/`.
All three tools also read the repository's own skills from `.agents/skills/` and its `AGENTS.md`.

## Grok loads the plugins too

Grok loads the commands, skills and hooks from plugins in the repository's `.grok/plugins/`. Link each
plugin you use, and enable it in `.grok/config.toml`:

```sh
ln -s ../../node_modules/playwright-agentic-kit/plugins/pw-agentic-core .grok/plugins/pw-agentic-core
```

```toml
[plugins]
enabled = ["pw-agentic-core"]
```

It takes effect after `/hooks-trust`, or the trust prompt. `grok inspect` lists what loaded. Link the Grok agents
as well: they give Grok's own tool names.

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
--config <ui config>`). Without it they stop with `BLOCKED` (`environment`) instead of
  writing an unrehearsed test; they do not fall back to the CLI. The investigator and the
  exploratory tester use `npx playwright cli` (the `playwright-cli` skill) and need no MCP
  server.
- **Models.** Claude model names are not carried over; each tool uses its default.
