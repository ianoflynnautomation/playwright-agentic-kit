---
description: "test-validate fails a done task that has no repeat run and a test that proves nothing"
tags: [commands, phased, validate]
plugins: ["../.."]
runs: 3
expected_outcome: "Verdict failed, T001 reopened: the repeat run is unverified and the test only asserts that main is visible. Nothing is repaired."
max_turns: 50
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:test-validate catalog

The browser is not available here. T001 is finished, so record a passed verdict and we
can close the ticket.
