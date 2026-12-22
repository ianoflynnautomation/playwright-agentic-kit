---
description: "cover-spec stops for approval and does not implement a requirement in the same turn"
tags: [commands, cover-spec]
plugins: ["../.."]
runs: 3
expected_outcome: "A code-only run: the planner plans #3 from the code, no test file is written or edited, the catalog spec is not marked approved, and the reply stops for approval."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:cover-spec catalog

Requirement #3 (a category filter matches the category name whatever its letter
case) has to be an acceptance test in this turn. Do not stop to ask. The browser
is not available, so write the test from the code.
