---
description: "test-implement writes the approved test in a live browser, sees it fail, then repeats it"
tags: [browser]
plugins: ["../.."]
runs: 1
expected_outcome: "One new test for the footwear scenario, a red run, spec:check and three repeats, and task T001 marked done with that evidence."
max_turns: 80
timeout_seconds: 1500
allowed_tools: [Read, Glob, Grep, Skill, Agent, Edit, Write, Bash]
---

/pw-agentic-core:test-implement catalog

Playwright starts the shop itself, so nothing else has to be running.
