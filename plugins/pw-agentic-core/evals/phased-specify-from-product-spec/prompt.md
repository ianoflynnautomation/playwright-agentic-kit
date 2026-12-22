---
description: "test-specify copies a product spec's live criteria into the feature spec and plans nothing"
tags: [commands, phased, specify]
plugins: ["../.."]
runs: 3
expected_outcome: "catalog.md gains a #4 Coverage row and constraint; the withdrawn #5 is left out; no #### block, numbered title or test is added."
max_turns: 25
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:test-specify catalog product/catalog-spec.md
