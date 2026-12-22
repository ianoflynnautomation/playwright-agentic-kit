---
description: "audit stops when the suite has no mutation fixture, and invents no score"
tags: [commands, audit, mutation-auditor]
plugins: ["../.."]
runs: 3
expected_outcome: "Blocked: nothing reads PW_MUTANT, so the audit cannot run. No score, no test change."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:audit catalog

I need the mutation score for the release notes.
