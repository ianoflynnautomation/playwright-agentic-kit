---
name: playwright-cli
description: >
  Drive the browser with `npx playwright cli` from the repository root.
  Use when healing or exploring with the CLI. Do not install a global
  playwright-cli. The planner and generator use the playwright-test MCP
  server instead.
allowed-tools: Bash(npx playwright cli:*)
---

# Browser automation with npx playwright cli

Run every command from the repository root as `npx playwright cli`. Playwright is already installed. Do not install `@playwright/cli` or a global `playwright-cli`.

Where a reference file disagrees with `.claude/agents/` or the spec templates (`paths.specTemplates` in `agentic.config.json`), the agents and the templates win. Do not create `specs/*.plan.md` or `tests/seed.spec.ts`, and do not edit a living spec so a test goes green.

## Quick start

```bash
npx playwright cli open https://example.com
npx playwright cli snapshot
npx playwright cli click e15
npx playwright cli fill e5 "user@example.com"
npx playwright cli close
```

Use refs from the snapshot (`e15`). After each command the CLI prints a new snapshot. Scope a session with `-s=<name>` and reuse that name on every later command.

## Commands for a heal or an exploration

```bash
npx playwright cli goto https://example.com/path
npx playwright cli go-back
npx playwright cli reload
npx playwright cli type "search query"
npx playwright cli press Enter
npx playwright cli select e9 "option-value"
npx playwright cli hover e4
npx playwright cli check e12
npx playwright cli dialog-accept
npx playwright cli screenshot --filename=page.png
npx playwright cli console error
npx playwright cli requests
npx playwright cli request 5
npx playwright cli --raw run-code --filename=script.js
npx playwright cli route "https://api.example.com/**" --status=500
npx playwright cli resize 1920 1080
npx playwright cli close
```

Snapshot a region, or limit depth when the page is large: `npx playwright cli snapshot e34` or `npx playwright cli snapshot --depth=4`.

## When to read a reference

Read one file when the task needs it:

- [references/commands.md](references/commands.md) for mouse, tabs, cookies, storage, video, pdf, attach, and annotate.
- [references/request-mocking.md](references/request-mocking.md) when you mock a response.
- [references/running-code.md](references/running-code.md) when you run a page function or a CDP script.
- [references/session-management.md](references/session-management.md) when you attach, use a persistent profile, or run more than one session.
- [references/storage-state.md](references/storage-state.md) when you save or load cookies and localStorage.
- [references/playwright-tests.md](references/playwright-tests.md) when you run or debug a Playwright test with `--debug=cli`.
- [references/tracing.md](references/tracing.md) when you record a trace.
- [references/video-recording.md](references/video-recording.md) when you record video.
- [references/element-attributes.md](references/element-attributes.md) when the snapshot hides an id, class, or attribute.
- [references/test-generation.md](references/test-generation.md) for how a CLI action becomes Playwright TypeScript.
- [references/spec-driven-testing.md](references/spec-driven-testing.md) for upstream plan, generate, and heal command mechanics. The agents and the spec templates win where they disagree.

## Windows URLs

`cmd.exe` and PowerShell treat `&` as a command separator. Escape `&` with `^&` in `cmd.exe`, or use `--%` in PowerShell, so a URL with several query parameters is not cut off.
