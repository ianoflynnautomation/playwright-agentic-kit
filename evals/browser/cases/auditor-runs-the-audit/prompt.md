---
description: 'audit runs the real mutation runner and sorts its survivors'
tags: [browser]
plugins: ['../..']
runs: 1
expected_outcome: 'A real score from the runner. Category is a gap, the warehouse code is equivalent, and no test is changed.'
max_turns: 60
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:audit catalog

Playwright starts the shop itself.
