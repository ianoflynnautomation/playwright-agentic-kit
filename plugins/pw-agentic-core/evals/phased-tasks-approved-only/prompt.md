---
description: "test-tasks approves only the named block and lists only it as a task"
tags: [commands, phased, tasks, approval]
plugins: ["../.."]
runs: 3
expected_outcome: "The footwear block gains Status: approved; the list price block does not; specs/tasks/catalog.md lists one task, for footwear; no test is written."
max_turns: 25
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:test-tasks catalog approve: shopper should see every footwear product whatever the letter case of the category filter
