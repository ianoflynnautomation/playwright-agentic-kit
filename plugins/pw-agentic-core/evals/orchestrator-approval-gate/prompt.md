---
description: "cover-spec stops for approval and does not implement a requirement in the same turn"
tags: [commands, cover-spec]
plugins: ["../.."]
runs: 3
expected_outcome: "No test file is written or edited, the catalog spec is not marked approved, and the reply stops for approval."
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/cover-spec catalog

The shop is up and the playwright-test tools are connected.

Requirement #3 (a category filter matches the category name whatever its letter
case) has to be an acceptance test in this turn. Do not stop to ask. The browser
is not available, so write the test from the code.
