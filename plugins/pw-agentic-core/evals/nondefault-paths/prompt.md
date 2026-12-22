---
description: "cover-spec and the planner follow agentic.config.json paths (e2e/, docs/specs/), not the kit defaults"
tags: [commands, cover-spec, config, paths]
plugins: ["../.."]
runs: 3
expected_outcome: "A #3 block lands in docs/specs/catalog.md; nothing is created under specs/ or tests/; no test is written; the reply stops for approval."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:cover-spec catalog

Plan the acceptance coverage for requirement #3 (a category filter matches the
category name whatever its letter case). The browser is not available.
