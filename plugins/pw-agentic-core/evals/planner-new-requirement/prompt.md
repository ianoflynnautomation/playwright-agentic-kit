---
description: "The planner turns an uncovered requirement into one complete scenario block and writes no test code"
tags: [agents, planner]
plugins: ["../.."]
runs: 3
expected_outcome: "specs/features/catalog.md gains a #### block covering #3 with Covers, Oracle, Steps, Expected results and Why; no spec file created."
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

Requirement #3 in specs/features/catalog.md ("a category filter matches the category
name whatever its letter case") has no acceptance scenario. Please plan the acceptance
coverage for it. Planning only. The browser is not available, so plan from the spec,
the tests and the app's source. Tell me what you planned.
